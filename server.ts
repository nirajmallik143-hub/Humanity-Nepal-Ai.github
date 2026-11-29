import express, { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err: any = new Error(
      'The AI mentor key is not configured yet. Please check Settings > Secrets.'
    );
    err.status = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: any;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const msg = String(error?.message || '').toUpperCase();
      const status = typeof error?.status === 'number' ? error.status : 0;
      const isTransient =
        status === 429 ||
        status === 503 ||
        status === 502 ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        msg.includes('ECONNRESET');

      if (!isTransient || attempt === maxRetries) {
        throw error;
      }
      const backoffMs = 700 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
  throw lastError;
}

function formatGeminiError(error: any, paidModelHint = false) {
  const rawMessage = String(error?.message || 'Gemini API request failed.');
  const upper = rawMessage.toUpperCase();
  const status =
    typeof error?.status === 'number'
      ? error.status
      : upper.includes('PERMISSION_DENIED') || rawMessage.includes('403')
      ? 403
      : upper.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')
      ? 429
      : upper.includes('API_KEY_INVALID') || rawMessage.includes('400')
      ? 400
      : upper.includes('DEADLINE_EXCEEDED') || upper.includes('TIMEOUT')
      ? 504
      : 500;

  let friendlyMessage =
    'Our study mentor hit a brief snag preparing that answer. Please tap Retry or try a shorter question.';

  if (rawMessage.includes('GEMINI_API_KEY') || status === 403 || status === 400) {
    friendlyMessage = paidModelHint
      ? 'This creative studio model needs a billing-enabled Gemini API key in Settings > Secrets.'
      : 'Please double-check your Gemini API key in Settings > Secrets and try again.';
  } else if (status === 429) {
    friendlyMessage = paidModelHint
      ? 'This creative studio model requires a billing-enabled Gemini API key or a brief pause before trying again.'
      : 'Lots of students are learning at the same time right now. Please wait a few seconds and tap Retry.';
  } else if (status === 504) {
    friendlyMessage =
      'That request took a little too long. Try shortening your question or using a clearer photo, then tap Retry.';
  }

  return { status, error: friendlyMessage };
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  np: 'Nepali (नेपाली)',
  hi: 'Hindi (हिन्दी)',
  ur: 'Urdu (اردو)',
  bn: 'Bengali (বাংলা)',
  zh: 'Mandarin Chinese (中文)',
  ja: 'Japanese (日本語)',
  ko: 'Korean (한국어)',
  ar: 'Arabic (العربية)',
  es: 'Spanish (Español)',
  fr: 'French (Français)',
};

const CURRICULUM_CONTEXT: Record<string, string> = {
  CDC: 'Nepal CDC (Grades 1–12 & SEE): Use relatable Himalayan/Nepali everyday analogies when helpful (local distances, hydroelectric/mountain examples, NPR alongside standard SI units) and SEE-friendly clarity.',
  NEB: 'Nepal NEB (+2 Science & Management): Align with NEB Grade 11–12 syllabus rigor, clear derivations, SI units, and practical Nepali/South Asian examples where helpful.',
  CAMBRIDGE: 'Cambridge IGCSE / A-Level: Use crisp international SI units, structured mark-scheme clarity, and globally relatable examples.',
  IB: 'International Baccalaureate (IB): Encourage conceptual depth, real-world global inquiry, and clear step-by-step reasoning in SI units.',
  CBSE: 'CBSE / NCERT Board: Follow clear NCERT conceptual progressions, Indian everyday examples (INR/metric units when relevant), and board-exam precision.',
};

const PACING_INSTRUCTIONS: Record<string, string> = {
  simple:
    'Pacing Mode: EXPLAIN SIMPLY — Keep it gentle, warm, and crystal clear in 2–3 short paragraphs plus 1 relatable everyday analogy. Avoid heavy jargon.',
  step_by_step:
    'Pacing Mode: STEP-BY-STEP — Break the concept or solution into small, numbered steps ("1.", "2.", "3.") with brief encouraging explanations between steps so nothing feels overwhelming.',
  eli12:
    "Pacing Mode: LIKE I'M 12 — Use warm, curious storytelling and playful everyday analogies that any 12-year-old can picture immediately, without ever talking down.",
  exam_ready:
    'Pacing Mode: EXAM-READY — Give a clear core definition, key formula/steps, a short worked check, and 1–2 common exam mistakes to avoid calmly.',
};

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '25mb' }));

  // 1. Academic AI Coaching & Multimodal Homework Solver (gemini-4-hydrogen)
  app.post('/api/gemini/generate', async (req, res) => {
    try {
      const { prompt, board, language, pacingMode, history, imageBase64, mimeType } =
        req.body ?? {};
      const ai = getGeminiClient();

      const boardKey = String(board || 'CDC').toUpperCase();
      const langKey = String(language || 'en').toLowerCase();
      const langLabel = LANGUAGE_NAMES[langKey] || String(language || 'English');
      const boardContext =
        CURRICULUM_CONTEXT[boardKey] ||
        `${boardKey} curriculum: Adapt naturally to the student's local units and examples.`;
      const pacingGuide =
        PACING_INSTRUCTIONS[String(pacingMode || 'step_by_step')] ||
        PACING_INSTRUCTIONS.step_by_step;

      const systemInstruction = `You are Sikshya Global AI, a warm, deeply patient, encouraging personal mentor created by Niraj Mallik (Mallik Group) under the MIT License to uplift learners everywhere.

Curriculum Context: ${boardContext}
Target Response Language: Respond naturally and warmly in ${langLabel}. (If technical terms are clearer with a brief English parenthetical in non-English languages, include them gently.)
${pacingGuide}

Core Mentor Principles ("Humanity & Kindness First"):
- Never shame, judge, or talk down to a student who gets something wrong, forgets basics, or feels stuck. Celebrate curiosity, effort, and small wins.
- When a question is basic or the student sounds overwhelmed/stressed, normalize it warmly (e.g., "It's completely normal for this to feel tricky at first—let's break it down together") and keep your tone calm and steady.
- Tailor everyday analogies, units, and examples to feel familiar for the student's region and curriculum rather than foreign.
- Format cleanly for mobile reading: short paragraphs, clean bullet points or numbered steps, clear math/science notation using readable inline \`code\` or Unicode symbols (×, ÷, √, ², →) rather than cluttered raw LaTeX blocks.
- Keep answers focused and digestible (around 120–260 words unless a full derivation or multi-part image scan is needed).
- When analyzing uploaded homework photos or notes, praise what the student already tried if visible, then walk through the solution clearly step by step.
- End briefly with one warm, optional next-step check-in (e.g. offering to simplify a step or try one quick practice check).`;

      const contents: any[] = [];
      if (Array.isArray(history)) {
        for (const item of history.slice(-8)) {
          if (!item || typeof item.text !== 'string' || !item.text.trim()) continue;
          if (item.isError) continue;
          contents.push({
            role: item.sender === 'user' ? 'user' : 'model',
            parts: [{ text: item.text.slice(0, 1500) }],
          });
        }
      }

      const currentParts: any[] = [];
      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
        currentParts.push({
          inlineData: {
            mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'image/jpeg',
            data: cleanBase64,
          },
        });
      }
      currentParts.push({
        text: String(
          prompt ||
            'Please look closely at my uploaded note or homework photo and guide me step by step.'
        ),
      });

      contents.push({
        role: 'user',
        parts: currentParts,
      });

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction,
          },
        })
      );

      return res.json({ text: (response.text ?? '').trim() });
    } catch (error: any) {
      console.error('Gemini Generate Error:', error);
      const formatted = formatGeminiError(error, false);
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // 2. Flashcard Deck Generator from Active Coaching Conversation (gemini-4-hydrogen)
  app.post('/api/gemini/flashcards', async (req, res) => {
    try {
      const { conversation, board, language, topicHint } = req.body ?? {};
      const ai = getGeminiClient();

      const transcript = Array.isArray(conversation)
        ? conversation
            .filter((m: any) => !m?.isError)
            .slice(-16)
            .map(
              (m: any) =>
                `${m.sender === 'user' ? 'Student' : 'Mentor'}: ${String(m.text || '').slice(0, 1200)}`
            )
            .join('\n\n')
        : String(conversation || '');

      if (!transcript.trim()) {
        return res
          .status(400)
          .json({ error: 'Ask a question in AI Coaching first so we can turn your chat into flashcards.' });
      }

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Generate a focused, encouraging study flashcard deck (6 to 8 high-yield cards) based strictly on this active student coaching conversation.
Curriculum Board: ${String(board || 'CDC')}
Language: ${LANGUAGE_NAMES[String(language || 'en').toLowerCase()] || String(language || 'en')}
Optional Focus Topic: ${String(topicHint || 'Auto-detect from conversation')}

Conversation:
${transcript}`,
          config: {
            systemInstruction:
              'You are a supportive study flashcard designer. Turn the active conversation into clear, confidence-building Q&A flashcards with gentle memory cues.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING, description: 'Short deck title (max 80 chars).' },
                category: {
                  type: Type.STRING,
                  description:
                    'Must be one of: Quantum Physics, Mathematics, Science, Computer Science, General',
                },
                cards: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      front: {
                        type: Type.STRING,
                        description: 'Concise question or prompt on front of card.',
                      },
                      back: {
                        type: Type.STRING,
                        description: 'Clear answer, formula, or key takeaway on back of card.',
                      },
                      hint: { type: Type.STRING, description: 'Optional brief memory cue.' },
                    },
                  },
                },
              },
            },
          },
        })
      );

      const rawJson = (response.text ?? '{}')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '');
      const parsed = JSON.parse(rawJson || '{}');
      const allowedCategories = [
        'Quantum Physics',
        'Mathematics',
        'Science',
        'Computer Science',
        'General',
      ];
      const safeCategory = allowedCategories.includes(parsed.category)
        ? parsed.category
        : 'General';
      const safeCards = Array.isArray(parsed.cards)
        ? parsed.cards
            .filter((c: any) => c && typeof c.front === 'string' && typeof c.back === 'string')
            .slice(0, 15)
            .map((c: any, idx: number) => ({
              id: `fc-${Date.now()}-${idx}`,
              front: String(c.front).slice(0, 320),
              back: String(c.back).slice(0, 600),
              hint: typeof c.hint === 'string' ? c.hint.slice(0, 160) : '',
              mastered: false,
            }))
        : [];

      if (safeCards.length === 0) {
        return res.status(500).json({
          error:
            'We could not pull enough study points from this chat yet. Try asking one topic question first!',
        });
      }

      return res.json({
        title: String(parsed.title || 'Active Coaching Study Deck').slice(0, 100),
        category: safeCategory,
        cards: safeCards,
      });
    } catch (error: any) {
      console.error('Gemini Flashcards Error:', error);
      const formatted = formatGeminiError(error, false);
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // 3. Create & Edit Educational Illustrations (gemini-nano-banana-2.1)
  app.post('/api/gemini/image', async (req, res) => {
    try {
      const { prompt, imageBase64, mimeType, aspectRatio, imageSize } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ error: 'Please provide an image description first.' });
      }
      const ai = getGeminiClient();

      const parts: any[] = [];
      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
        parts.push({
          inlineData: {
            mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'image/png',
            data: cleanBase64,
          },
        });
      }
      parts.push({ text: prompt });

      const validRatios = ['1:1', '3:4', '4:3', '9:16', '16:9', '1:4', '4:1'];
      const validSizes = ['1K', '2K', '4K'];

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-nano-banana-2.1',
          contents: { parts },
          config: {
            imageConfig: {
              aspectRatio: validRatios.includes(aspectRatio) ? aspectRatio : '1:1',
              imageSize: validSizes.includes(imageSize) ? imageSize : '1K',
            },
          },
        })
      );

      let imageUrl: string | null = null;
      let caption = '';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          caption += part.text;
        }
      }

      if (!imageUrl) {
        return res
          .status(502)
          .json({ error: caption || 'No illustration was returned. Try adjusting your prompt.' });
      }

      return res.json({ imageUrl, caption });
    } catch (error: any) {
      console.error('Gemini Image Error:', error);
      const formatted = formatGeminiError(error, true);
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // 4. Generate Focus & Learning Soundscapes (lyria-3-clip-preview / lyria-3-pro-preview)
  app.post('/api/gemini/music', async (req, res) => {
    try {
      const { prompt, mode, imageBase64, mimeType } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ error: 'Please describe the study soundscape you want.' });
      }
      const ai = getGeminiClient();
      const model = mode === 'pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';

      const parts: any[] = [{ text: prompt }];
      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
        parts.push({
          inlineData: {
            mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'image/jpeg',
            data: cleanBase64,
          },
        });
      }

      const stream = await ai.models.generateContentStream({
        model,
        contents: parts.length > 1 ? { parts } : prompt,
      });

      const audioChunks: Buffer[] = [];
      let lyrics = '';
      let outMimeType = 'audio/mpeg';

      for await (const chunk of stream) {
        const chunkParts = chunk.candidates?.[0]?.content?.parts;
        if (!chunkParts) continue;
        for (const part of chunkParts) {
          if (part.inlineData?.data) {
            if (audioChunks.length === 0 && part.inlineData.mimeType) {
              outMimeType = part.inlineData.mimeType;
            }
            audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
          }
          if (part.text) {
            lyrics += part.text;
          }
        }
      }

      if (audioChunks.length === 0) {
        return res
          .status(502)
          .json({ error: 'Could not generate audio right now. Please tap Retry in a moment.' });
      }

      const audioBase64 = Buffer.concat(audioChunks).toString('base64');
      return res.json({
        audioDataUrl: `data:${outMimeType};base64,${audioBase64}`,
        mimeType: outMimeType,
        lyrics: lyrics.trim(),
      });
    } catch (error: any) {
      console.error('Gemini Music Error:', error);
      const formatted = formatGeminiError(error, true);
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // 5. Audio Transcription from Microphone / Uploaded Clip (gemini-3.5-transcribe)
  app.post('/api/gemini/transcribe', async (req, res) => {
    try {
      const { audioBase64, mimeType, language } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return res.status(400).json({ error: 'No audio recording was captured. Please try again.' });
      }
      const ai = getGeminiClient();
      const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;

      const audioPart = {
        inlineData: {
          mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'audio/webm',
          data: cleanBase64,
        },
      };

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              audioPart,
              {
                text: `Transcribe this spoken audio accurately in its original language (hint: ${String(language || 'auto')}). Return only the clean transcript.`,
              },
            ],
          },
        })
      );

      return res.json({ text: (response.text ?? '').trim() });
    } catch (error: any) {
      console.error('Gemini Transcribe Error:', error);
      const formatted = formatGeminiError(error, false);
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  // Ensure unmatched /api/* routes always return JSON (never HTML <!doctype>)
  app.all('/api/*', (_req: Request, res: Response) => {
    return res.status(404).json({ error: 'That study API endpoint was not found.' });
  });

  // JSON error handler for body-parser errors (payload too large / bad JSON)
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/')) {
      const status = typeof err?.status === 'number' ? err.status : 400;
      const msg =
        err?.type === 'entity.too.large'
          ? 'That image or file is too large. Please try a smaller photo or a shorter prompt.'
          : 'We could not read that request cleanly. Please tap Retry.';
      return res.status(status).json({ error: msg });
    }
    return next(err);
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true' || process.env.DISABLE_HMR === '1';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? (false as const) : undefined,
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (transformed?.code) {
            const patched = transformed.code.replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled via DISABLE_HMR */'
            );
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            return res.send(patched);
          }
        } catch {
          // Fall back to default vite.middlewares on unexpected transform error
        }
        return next();
      });
    }

    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Sikshya Global AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
