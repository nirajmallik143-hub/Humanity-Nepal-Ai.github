import {
  ApiRequest,
  ApiResponse,
  applyCors,
  formatGeminiError,
  getGeminiClient,
  parseBody,
} from '../_lib/gemini.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (applyCors(req, res)) return;
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const { prompt, mode, imageBase64, mimeType } = await parseBody(req);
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
    return res.status(200).json({
      audioDataUrl: `data:${outMimeType};base64,${audioBase64}`,
      mimeType: outMimeType,
      lyrics: lyrics.trim(),
    });
  } catch (error: any) {
    console.error('Vercel Gemini Music Error:', error);
    const formatted = formatGeminiError(error, true);
    return res.status(formatted.status).json({ error: formatted.error });
  }
}
