import express from 'express';
import dotenv from 'dotenv';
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
      'GEMINI_API_KEY is not configured. Please check Settings > Secrets.'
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

function formatGeminiError(error: any, paidModelHint = false) {
  const rawMessage = error?.message || 'Gemini API request failed.';
  const status =
    typeof error?.status === 'number'
      ? error.status
      : rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403')
      ? 403
      : rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')
      ? 429
      : rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('400')
      ? 400
      : 500;

  let friendlyMessage = rawMessage;
  if (paidModelHint && (status === 403 || status === 429 || rawMessage.toLowerCase().includes('billing') || rawMessage.toLowerCase().includes('paid'))) {
    friendlyMessage =
      'This creative studio model requires a billing-enabled Gemini API key in Settings > Secrets.';
  }
  return { status, error: friendlyMessage };
}

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '30mb' }));

  // 1. Academic AI Coaching & Multimodal Homework Solver (gemini-4-hydrogen)
  app.post('/api/gemini/generate', async (req, res) => {
    try {
      const { prompt, board, language, imageBase64, mimeType } = req.body ?? {};
      const ai = getGeminiClient();

      const parts: any[] = [];
      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
        parts.push({
          inlineData: {
            mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'image/jpeg',
            data: cleanBase64,
          },
        });
      }

      const systemInstruction = `You are Sikshya Global AI, a universal educational coach developed by Niraj Mallik (Mallik Group 7G Architecture) under the MIT License to empower learners worldwide.
Curriculum Board: ${String(board || 'GENERAL / GLOBAL')}
Target Response Language: ${String(language || 'English')}
Instructions:
- Provide clear, step-by-step academic explanations with formulas, derivations, and real-world examples.
- Cover Physics, Quantum Mechanics, Mathematics, Chemistry, Biology, Computer Science, and Humanities thoroughly.
- If analyzing notes or homework images, solve all problems methodically with step-by-step verification.`;

      parts.push({
        text: String(prompt || 'Please explain and solve this note / homework problem.'),
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction,
        },
      });

      return res.json({ text: response.text ?? '' });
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
            .slice(-16)
            .map((m: any) => `${m.sender === 'user' ? 'Student' : 'Coach'}: ${String(m.text || '').slice(0, 1200)}`)
            .join('\n\n')
        : String(conversation || '');

      if (!transcript.trim()) {
        return res.status(400).json({ error: 'Active conversation is empty. Ask a question in AI Coaching first.' });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate a focused study flashcard deck (6 to 8 high-yield cards) based strictly on this active student coaching conversation.
Curriculum Board: ${String(board || 'CDC')}
Language: ${String(language || 'en')}
Optional Focus Topic: ${String(topicHint || 'Auto-detect from conversation')}

Conversation:
${transcript}`,
        config: {
          systemInstruction:
            'You are an academic flashcard architect. Distill the active conversation into crisp, testable question/answer flashcards with helpful memory hints.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Short deck title (max 80 chars).' },
              category: {
                type: Type.STRING,
                description: 'Must be one of: Quantum Physics, Mathematics, Science, Computer Science, General',
              },
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING, description: 'Concise question or prompt on front of card.' },
                    back: { type: Type.STRING, description: 'Clear answer, formula, or key takeaway on back of card.' },
                    hint: { type: Type.STRING, description: 'Optional brief memory cue.' },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim() || '{}');
      const allowedCategories = ['Quantum Physics', 'Mathematics', 'Science', 'Computer Science', 'General'];
      const safeCategory = allowedCategories.includes(parsed.category) ? parsed.category : 'General';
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
        return res.status(500).json({ error: 'Could not extract flashcards from conversation. Try discussing a topic first.' });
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
        return res.status(400).json({ error: 'Please provide an image prompt.' });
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

      const response = await ai.models.generateContent({
        model: 'gemini-nano-banana-2.1',
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: validRatios.includes(aspectRatio) ? aspectRatio : '1:1',
            imageSize: validSizes.includes(imageSize) ? imageSize : '1K',
          },
        },
      });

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
        return res.status(502).json({ error: caption || 'No image was returned by the model.' });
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
        return res.status(400).json({ error: 'Please provide a music prompt.' });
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
        return res.status(502).json({ error: 'No audio data returned from Lyria model.' });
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
        return res.status(400).json({ error: 'No audio recording provided.' });
      }
      const ai = getGeminiClient();
      const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;

      const audioPart = {
        inlineData: {
          mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'audio/webm',
          data: cleanBase64,
        },
      };

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            audioPart,
            {
              text: `Transcribe this spoken audio accurately in its original language (hint: ${String(language || 'auto')}). Return only the clean transcript.`,
            },
          ],
        },
      });

      return res.json({ text: (response.text ?? '').trim() });
    } catch (error: any) {
      console.error('Gemini Transcribe Error:', error);
      const formatted = formatGeminiError(error, false);
      return res.status(formatted.status).json({ error: formatted.error });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sikshya Global AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
