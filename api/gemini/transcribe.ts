import {
  ApiRequest,
  ApiResponse,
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
    const { audioBase64, mimeType, language } = await parseBody(req);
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

    return res.status(200).json({ text: (response.text ?? '').trim() });
  } catch (error: any) {
    console.error('Vercel Gemini Transcribe Error:', error);
    const formatted = formatGeminiError(error, false);
    return res.status(formatted.status).json({ error: formatted.error });
  }
}
