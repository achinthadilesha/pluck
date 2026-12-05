/* Gets the bytes of an image: from the panel first, then with the page's help. */
import { sniffMime } from '../encode/sniff.ts';
import type { SourceImage } from '../encode/types.ts';
import { withTimeout } from '../pool.ts';
import type { FoundImage } from '../types.ts';

/** A transfer with no new data for this long has stalled. */
const STALL_MS = 30_000;
const PAGE_TIMEOUT_MS = 60_000;

function asSource(bytes: Uint8Array<ArrayBuffer>): SourceImage {
  const mime = sniffMime(bytes);
  // A "hotlinking not allowed" page can arrive with a 200 status.
  if (!mime) throw new Error('The server did not send an image');
  return { bytes, mime };
}

async function read(
  url: string,
  expected: number,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  const stall = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const alive = () => {
    clearTimeout(timer);
    timer = setTimeout(() => stall.abort(new Error('The download stalled')), STALL_MS);
  };

  try {
    alive();
    const response = await fetch(url, {
      credentials: 'include',
      // The scan already downloaded this file, so the cached copy is the one that was measured.
      cache: 'force-cache',
      signal: AbortSignal.any([signal, stall.signal]),
    });
    if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);

    const total = Number(response.headers.get('content-length')) || expected;
    const chunks: Uint8Array[] = [];
    let received = 0;
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      alive();
      chunks.push(value);
      received += value.length;
      if (total > 0) onProgress(Math.min(1, received / total));
    }

    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    return bytes;
  } finally {
    clearTimeout(timer);
  }
}

/** Settles like `task`, but rejects as soon as the signal aborts. */
function untilAborted<T>(task: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new Error('Cancelled'));
    if (signal.aborted) abort();
    signal.addEventListener('abort', abort, { once: true });
    task.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

/** Asks the page to read a file with its own cookies and referrer; null if it cannot. */
export type PageReader = (url: string) => Promise<string | null>;

async function readThroughPage(page: PageReader, url: string): Promise<Uint8Array<ArrayBuffer>> {
  const dataUrl = await withTimeout(page(url), PAGE_TIMEOUT_MS, null);
  if (!dataUrl) throw new Error('The page could not read the image either');
  return new Uint8Array(await (await fetch(dataUrl)).arrayBuffer());
}

export function createSourceFetcher(page: PageReader | null) {
  return async (
    image: FoundImage,
    onProgress: (fraction: number) => void,
    signal: AbortSignal,
  ): Promise<SourceImage> => {
    const url = image.resolvedUrl;
    // Only the page can open its own blob: URLs.
    const pageOnly = url.startsWith('blob:');
    try {
      if (pageOnly) throw new Error('A blob: URL belongs to the page');
      return asSource(await read(url, image.bytes ?? 0, onProgress, signal));
    } catch (error) {
      if (signal.aborted || !page || !/^(https?|blob):/i.test(url)) throw error;
      const source = asSource(await untilAborted(readThroughPage(page, url), signal));
      onProgress(1);
      return source;
    }
  };
}
