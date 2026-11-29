import {
  ApiRequest,
  ApiResponse,
  CURRICULUM_CONTEXT,
  LANGUAGE_NAMES,
  PACING_INSTRUCTIONS,
  applyCors,
  formatGeminiError,
  getGeminiClient,
  parseBody,
  withGeminiRetry,
} from '../_lib/gemini.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const { prompt, board, language, pacingMode, history, imageBase64, mimeType } =
      await parseBody(req);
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

    return res.status(200).json({ text: (response.text ?? '').trim() });
  } catch (error: any) {
    console.error('Vercel Gemini Generate Error:', error);
    const formatted = formatGeminiError(error, false);
    return res.status(formatted.status).json({ error: formatted.error });
  }
}
