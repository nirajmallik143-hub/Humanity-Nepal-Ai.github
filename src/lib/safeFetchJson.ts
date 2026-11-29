export interface SafeFetchOptions extends RequestInit {
  timeoutMs?: number;
}

function friendlyStatusError(status: number, fallback?: string): string {
  if (status === 413) {
    return 'That photo or file was a bit too large for a fast upload. Please try a clearer crop or a shorter question.';
  }
  if (status === 408 || status === 504) {
    return 'The connection took a little too long to respond. Please check your internet and tap Retry.';
  }
  if (status === 429) {
    return 'Our study mentor is helping lots of learners right now. Please wait a few seconds and tap Retry.';
  }
  if (status === 403 || status === 401) {
    return 'This feature needs permissions or server setup to be refreshed before it can respond.';
  }
  if (status >= 500) {
    return 'Our study service had a brief hiccup. Please tap Retry in a moment.';
  }
  return fallback || 'Something interrupted that request. Please tap Retry in a moment.';
}

export function resolveApiUrl(url: string): string {
  const apiBase =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? String(import.meta.env.VITE_API_BASE_URL).trim().replace(/\/$/, '')
      : '';
  if (apiBase && url.startsWith('/api/')) {
    return `${apiBase}${url}`;
  }
  return url;
}

export async function safeFetchJson<T = any>(
  url: string,
  options: SafeFetchOptions = {}
): Promise<T> {
  const { timeoutMs = 45000, ...fetchOptions } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const targetUrl = resolveApiUrl(url);

  try {
    const res = await fetch(targetUrl, {
      ...fetchOptions,
      signal: controller.signal,
    });

    const rawText = await res.text();
    const trimmed = rawText.trim();
    const looksLikeHtml =
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<!DOCTYPE') ||
      trimmed.startsWith('<html') ||
      trimmed.startsWith('<HTML') ||
      trimmed.startsWith('<');

    let parsed: any = null;
    if (trimmed && !looksLikeHtml) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        parsed = null;
      }
    }

    if (!res.ok) {
      const serverMessage =
        parsed && typeof parsed.error === 'string' && parsed.error.trim()
          ? parsed.error.trim()
          : '';
      // Avoid surfacing raw technical syntax errors to students
      if (
        serverMessage &&
        !serverMessage.includes('Unexpected token') &&
        !serverMessage.includes('<!doctype')
      ) {
        throw new Error(serverMessage);
      }
      throw new Error(friendlyStatusError(res.status));
    }

    if (looksLikeHtml || parsed === null) {
      throw new Error(
        'The server sent back an unexpected page instead of a study response. Please check your connection and tap Retry.'
      );
    }

    return parsed as T;
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error(
        'That took longer than expected on your current connection. Please try a shorter prompt or tap Retry.'
      );
    }
    const msg = String(err?.message || '');
    if (
      msg.includes('Failed to fetch') ||
      msg.includes('NetworkError') ||
      msg.includes('Load failed')
    ) {
      throw new Error(
        'Unable to reach the study server right now. Please check your internet connection and tap Retry.'
      );
    }
    if (msg.includes('Unexpected token') || msg.includes('is not valid JSON')) {
      throw new Error(
        'We received an incomplete response over the network. Please tap Retry in a moment.'
      );
    }
    throw new Error(msg || 'Something went wrong while contacting your study mentor.');
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Downscales large camera photos in the browser so low-end phones and slow
 * connections can upload homework scans quickly without hitting payload limits.
 */
export function compressImageFile(
  file: File,
  maxDimension = 1280,
  quality = 0.82
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const originalDataUrl = String(reader.result || '');
      if (file.size <= 350 * 1024 && file.type !== 'image/heic') {
        resolve({ dataUrl: originalDataUrl, mimeType: file.type || 'image/jpeg' });
        return;
      }

      const img = new Image();
      img.onerror = () => {
        // Fallback to raw data URL if browser cannot decode into canvas
        resolve({ dataUrl: originalDataUrl, mimeType: file.type || 'image/jpeg' });
      };
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: originalDataUrl, mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve({ dataUrl: compressed, mimeType: 'image/jpeg' });
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
