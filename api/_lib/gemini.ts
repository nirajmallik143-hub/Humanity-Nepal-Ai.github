import { GoogleGenAI } from '@google/genai';
import type { IncomingMessage } from 'http';

export interface ApiRequest extends IncomingMessage {
  method?: string;
  body?: unknown;
}

export interface ApiResponse {
  statusCode: number;
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(payload: unknown): void;
  end(chunk?: string): void;
}

export function applyCors(req: ApiRequest, res: ApiResponse): boolean {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}

export async function parseBody(req: ApiRequest): Promise<Record<string, any>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, any>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err: any = new Error(
      'The AI mentor key is not configured yet. Set GEMINI_API_KEY in Vercel Environment Variables.'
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

export async function withGeminiRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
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

export function formatGeminiError(error: any, paidModelHint = false) {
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
      ? 'This creative studio model needs a billing-enabled GEMINI_API_KEY in environment settings.'
      : 'Please double-check GEMINI_API_KEY in your environment settings and try again.';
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

export const LANGUAGE_NAMES: Record<string, string> = {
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

export const CURRICULUM_CONTEXT: Record<string, string> = {
  CDC: 'Nepal CDC (Grades 1–12 & SEE): Use relatable Himalayan/Nepali everyday analogies when helpful (local distances, hydroelectric/mountain examples, NPR alongside standard SI units) and SEE-friendly clarity.',
  NEB: 'Nepal NEB (+2 Science & Management): Align with NEB Grade 11–12 syllabus rigor, clear derivations, SI units, and practical Nepali/South Asian examples where helpful.',
  CAMBRIDGE: 'Cambridge IGCSE / A-Level: Use crisp international SI units, structured mark-scheme clarity, and globally relatable examples.',
  IB: 'International Baccalaureate (IB): Encourage conceptual depth, real-world global inquiry, and clear step-by-step reasoning in SI units.',
  CBSE: 'CBSE / NCERT Board: Follow clear NCERT conceptual progressions, Indian everyday examples (INR/metric units when relevant), and board-exam precision.',
};

export const PACING_INSTRUCTIONS: Record<string, string> = {
  simple:
    'Pacing Mode: EXPLAIN SIMPLY — Keep it gentle, warm, and crystal clear in 2–3 short paragraphs plus 1 relatable everyday analogy. Avoid heavy jargon.',
  step_by_step:
    'Pacing Mode: STEP-BY-STEP — Break the concept or solution into small, numbered steps ("1.", "2.", "3.") with brief encouraging explanations between steps so nothing feels overwhelming.',
  eli12:
    "Pacing Mode: LIKE I'M 12 — Use warm, curious storytelling and playful everyday analogies that any 12-year-old can picture immediately, without ever talking down.",
  exam_ready:
    'Pacing Mode: EXAM-READY — Give a clear core definition, key formula/steps, a short worked check, and 1–2 common exam mistakes to avoid calmly.',
};
