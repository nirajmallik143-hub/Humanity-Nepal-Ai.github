import { Type } from '@google/genai';
import {
  ApiRequest,
  ApiResponse,
  LANGUAGE_NAMES,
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
    const { conversation, board, language, topicHint } = await parseBody(req);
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

    return res.status(200).json({
      title: String(parsed.title || 'Active Coaching Study Deck').slice(0, 100),
      category: safeCategory,
      cards: safeCards,
    });
  } catch (error: any) {
    console.error('Vercel Gemini Flashcards Error:', error);
    const formatted = formatGeminiError(error, false);
    return res.status(formatted.status).json({ error: formatted.error });
  }
}
