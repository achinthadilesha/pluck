/*
 * Converts images when the side panel is not involved. An offscreen document has a DOM and
 * canvas but only chrome.runtime, so the service worker does the actual download.
 */
import { createNaming, outputName, pathIn } from '../shared/download/naming.ts';
import { createSourceFetcher } from '../shared/download/source.ts';
import type { PageReader } from '../shared/download/source.ts';
import { encodeExport } from '../shared/encode/index.ts';
import { isMessage } from '../shared/messages.ts';
import type { OffscreenMessage, ProducedFile, WorkerMessage } from '../shared/messages.ts';

type Produce = Extract<OffscreenMessage, { type: 'OFFSCREEN_PRODUCE' }>;

/** One image should never take this long. */
const TIMEOUT_MS = 120_000;

function readerFor(tabId: number | null): PageReader | null {
  if (tabId === null) return null;
  return (url) => {
    const message: WorkerMessage = { type: 'PAGE_FETCH', tabId, url };
    return chrome.runtime.sendMessage<WorkerMessage, string | null>(message);
  };
}

async function produce({ image, format, options, pageUrl, tabId }: Produce): Promise<ProducedFile> {
  const source = await createSourceFetcher(readerFor(tabId))(
    image,
    () => {},
    AbortSignal.timeout(TIMEOUT_MS),
  );
  const encoded = await encodeExport(source, { ...options, format }, false);
  const naming = createNaming(options, pageUrl, 1);
  const name = outputName(naming, image, 1, encoded, encoded.extension);
  return { blobUrl: URL.createObjectURL(encoded.blob), path: pathIn(naming, name) };
}

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  // Only the service worker gives orders: it has no tab.
  if (sender.id !== chrome.runtime.id || sender.tab) return false;
  if (
    isMessage<OffscreenMessage, 'OFFSCREEN_RELEASE'>(message, 'OFFSCREEN_RELEASE', {
      blobUrl: 'string',
    })
  ) {
    URL.revokeObjectURL(message.blobUrl);
    return false;
  }
  if (!isMessage<OffscreenMessage, 'OFFSCREEN_PRODUCE'>(message, 'OFFSCREEN_PRODUCE')) return false;
  produce(message).then(sendResponse, (error: unknown) => {
    console.warn('Pluck: could not convert', message.image.resolvedUrl, error);
    sendResponse(null);
  });
  return true;
});
