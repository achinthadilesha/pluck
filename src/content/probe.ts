import type { WorkerMessage } from '../shared/messages.ts';
import { PROBE_TIMEOUT_MS, probeImage } from '../shared/probe.ts';
import type { ProbeResult } from '../shared/probe.ts';
import type { Size } from '../shared/types.ts';

async function askWorker(url: string): Promise<ProbeResult | null> {
  const message: WorkerMessage = { type: 'PROBE', url };
  try {
    return (await chrome.runtime.sendMessage<WorkerMessage, ProbeResult | null>(message)) ?? null;
  } catch {
    return null;
  }
}

/**
 * Same-origin and blob: images are read here, with the page's cookies. Everything else goes
 * through the service worker, which is not limited by CORS.
 */
export async function probeFromPage(url: string): Promise<ProbeResult | null> {
  if (url.startsWith('blob:')) return probeImage(url);
  if (new URL(url).origin === location.origin) {
    const local = await probeImage(url, { credentials: 'include', cache: 'force-cache' });
    if (local) return local;
  }
  return askWorker(url);
}

/** Last resort for files that cannot be fetched: let the page decode the image. */
export function loadSize(url: string): Promise<Size | null> {
  return new Promise((resolve) => {
    const image = new Image();
    const timer = setTimeout(() => resolve(null), PROBE_TIMEOUT_MS);
    const done = (size: Size | null) => {
      clearTimeout(timer);
      resolve(size);
    };
    image.onload = () =>
      done(image.naturalWidth ? { w: image.naturalWidth, h: image.naturalHeight } : null);
    image.onerror = () => done(null);
    image.src = url;
  });
}

/** Reads a file as the page (its cookies and referrer) and returns it as a data: URL. */
export async function toDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { credentials: 'include' });
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
