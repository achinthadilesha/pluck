/* "Copy image", "Copy image URL" and "Open in new tab" on the detail screen. */
import { tabPageReader } from '../../shared/download/pageReader.ts';
import { createSourceFetcher } from '../../shared/download/source.ts';
import { encodeImage } from '../../shared/encode/index.ts';
import type { FoundImage } from '../../shared/types.ts';
import { scannedTab } from './scan.ts';
import { currentOptions } from './settings.ts';

function fetchSource(image: FoundImage) {
  const tabId = scannedTab();
  const fetcher = createSourceFetcher(tabId === null ? null : tabPageReader(tabId));
  return fetcher(image, () => {}, new AbortController().signal);
}

async function asPng(image: FoundImage): Promise<Blob> {
  const options = { ...currentOptions.peek(), format: 'PNG' as const };
  return (await encodeImage(await fetchSource(image), options)).blob;
}

/** The clipboard accepts PNG. The promise is handed over at once, while the click counts. */
export async function copyImage(image: FoundImage): Promise<void> {
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': asPng(image) })]);
}

export async function copyUrl(image: FoundImage): Promise<void> {
  await navigator.clipboard.writeText(image.resolvedUrl);
}

export async function openInTab(image: FoundImage): Promise<void> {
  let url = image.resolvedUrl;
  // Chrome will not open data: URLs in a tab, so they are re-wrapped.
  if (!/^https?:/i.test(url)) {
    const { bytes, mime } = await fetchSource(image);
    url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  }
  await chrome.tabs.create({ url });
}
