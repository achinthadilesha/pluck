/* Requests left for the panel by the service worker, which may arrive before it is open. */
import { effect, signal } from '@preact/signals';
import { DOWNLOAD_ALL_KEY, INTENT_LIFETIME_MS, OPEN_IMAGE_KEY } from '../../shared/intents.ts';
import type { DownloadAllIntent, OpenImageIntent } from '../../shared/intents.ts';
import { exportOptions } from '../../shared/exportOptions.ts';
import { job, startDownload } from './download.ts';
import { minSize, typeFilter, visible } from './gallery.ts';
import { goTo } from './route.ts';
import { scannedTab } from './scan.ts';
import { images, settings, status } from './store.ts';

const openImage = signal<OpenImageIntent | null>(null);
const downloadAll = signal<DownloadAllIntent | null>(null);

/** "Open in Pluck panel": shows that image's detail once the scan has found it. */
function showWhenFound(): void {
  const intent = openImage.value;
  if (!intent || status.value === 'scanning' || scannedTab() !== intent.tabId) return;
  const match = images.value.find(
    (image) => image.pageUrl === intent.url || image.resolvedUrl === intent.url,
  );
  if (!match) return;
  // Make sure the gallery lists it, so that Back lands somewhere sensible.
  if (!visible.peek().some((image) => image.id === match.id)) {
    minSize.value = 0;
    typeFilter.value = 'all';
  }
  openImage.value = null;
  goTo({ name: 'detail', id: match.id });
}

/** The shortcut: every visible image, in the default format, once the scan is complete. */
function downloadWhenScanned(): void {
  const intent = downloadAll.value;
  if (!intent || status.value === 'scanning') return;
  downloadAll.value = null;
  const expired = Date.now() - intent.at > INTENT_LIFETIME_MS;
  if (expired || job.peek() || status.peek() !== 'done') return;
  const current = settings.peek();
  void startDownload(visible.peek(), exportOptions(current, current.defaultFormat));
}

export function watchIntents(): () => void {
  const ownWindow = chrome.windows.getCurrent().then((window) => window.id);

  const take = async (key: string, value: unknown) => {
    if (!value) return;
    if (key === OPEN_IMAGE_KEY) {
      openImage.value = value as OpenImageIntent;
    } else {
      const intent = value as DownloadAllIntent;
      // Each window has its own panel; only the one the shortcut was pressed in acts.
      if (intent.windowId !== (await ownWindow)) return;
      downloadAll.value = intent;
    }
    void chrome.storage.session.remove(key);
  };

  const keys = [OPEN_IMAGE_KEY, DOWNLOAD_ALL_KEY];
  const onChanged = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area !== 'session') return;
    for (const key of keys) void take(key, changes[key]?.newValue);
  };
  chrome.storage.onChanged.addListener(onChanged);
  void chrome.storage.session.get(keys).then((data) => {
    for (const key of keys) void take(key, data[key]);
  });
  const stopShowing = effect(showWhenFound);
  const stopDownloading = effect(downloadWhenScanned);
  return () => {
    chrome.storage.onChanged.removeListener(onChanged);
    stopShowing();
    stopDownloading();
  };
}
