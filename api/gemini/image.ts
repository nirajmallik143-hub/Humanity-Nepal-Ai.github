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
    const { prompt, imageBase64, mimeType, aspectRatio, imageSize } = await parseBody(req);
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

    return res.status(200).json({ imageUrl, caption });
  } catch (error: any) {
    console.error('Vercel Gemini Image Error:', error);
    const formatted = formatGeminiError(error, true);
    return res.status(formatted.status).json({ error: formatted.error });
  }
}
