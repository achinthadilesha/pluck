import { toImageMime } from './mime.ts';
import { svgSize } from './svgSize.ts';
import type { Size } from './types.ts';

export const PROBE_TIMEOUT_MS = 8000;

export interface ProbeResult {
  mime: string;
  bytes: number;
  /** null when the file could not be decoded here. */
  natural: Size | null;
}

async function readSize(blob: Blob, mime: string): Promise<Size | null> {
  // createImageBitmap cannot decode SVG blobs.
  if (mime === 'image/svg+xml') return svgSize(await blob.text());
  try {
    const bitmap = await createImageBitmap(blob);
    const size = { w: bitmap.width, h: bitmap.height };
    bitmap.close();
    return size;
  } catch {
    return null;
  }
}

/** Fetches an image and reads its type, file size and dimensions. */
export async function probeImage(url: string, init: RequestInit = {}): Promise<ProbeResult | null> {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    const mime = toImageMime(response.headers.get('content-type'));
    if (!response.ok || !mime) {
      await response.body?.cancel();
      return null;
    }
    const blob = await response.blob();
    return { mime, bytes: blob.size, natural: await readSize(blob, mime) };
  } catch {
    // Network error, CORS refusal or timeout: the caller falls back to what the page knows.
    return null;
  }
}
