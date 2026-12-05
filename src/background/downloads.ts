/* Downloads started on the page itself, which work with the side panel closed. */
import { saveUrl } from '../shared/download/save.ts';
import { tabPageReader } from '../shared/download/pageReader.ts';
import { exportOptions } from '../shared/exportOptions.ts';
import { isMessage, isReadableUrl } from '../shared/messages.ts';
import type {
  OffscreenMessage,
  PageFormat,
  ProducedFile,
  WorkerMessage,
} from '../shared/messages.ts';
import { loadSettings } from '../shared/settings.ts';
import type { FoundImage } from '../shared/types.ts';
import { withOffscreen } from './offscreen.ts';

const SAVE_TIMEOUT_MS = 120_000;

export async function downloadFromPage(
  image: FoundImage,
  format: PageFormat,
  tab: chrome.tabs.Tab,
): Promise<boolean> {
  if (!isReadableUrl(image.resolvedUrl)) return false;
  const settings = await loadSettings();
  const options = exportOptions(settings, format === 'ORIGINAL' ? settings.defaultFormat : format);
  try {
    return await withOffscreen(async () => {
      const file = await chrome.runtime.sendMessage<OffscreenMessage, ProducedFile>({
        type: 'OFFSCREEN_PRODUCE',
        image,
        format,
        options,
        pageUrl: tab.url ?? '',
        tabId: tab.id ?? null,
      });
      if (!file) return false;
      try {
        await saveUrl(file.blobUrl, file.path, AbortSignal.timeout(SAVE_TIMEOUT_MS));
        return true;
      } finally {
        await chrome.runtime.sendMessage<OffscreenMessage>({
          type: 'OFFSCREEN_RELEASE',
          blobUrl: file.blobUrl,
        });
      }
    });
  } catch (error) {
    console.warn('Pluck: could not save', image.resolvedUrl, error);
    return false;
  }
}

const isImage = (value: unknown): value is FoundImage =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as FoundImage).resolvedUrl === 'string' &&
  typeof (value as FoundImage).natural?.w === 'number';

export function listenForPageDownloads(): void {
  chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return false;

    if (isMessage<WorkerMessage, 'DOWNLOAD'>(message, 'DOWNLOAD', { format: 'string' })) {
      if (!sender.tab || !isImage(message.image)) return false;
      void downloadFromPage(message.image, message.format, sender.tab).then(sendResponse);
      return true;
    }

    // Relays the offscreen page's request to the tab, which it cannot reach itself.
    const wanted = isMessage<WorkerMessage, 'PAGE_FETCH'>(message, 'PAGE_FETCH', {
      tabId: 'number',
      url: 'string',
    });
    if (!wanted || sender.tab) return false;
    tabPageReader(message.tabId)(message.url).then(sendResponse, () => sendResponse(null));
    return true;
  });
}
