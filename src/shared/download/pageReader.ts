import type { PageMessage } from '../messages.ts';
import type { PageReader } from './source.ts';

/** Reads files through the scripts running in a tab. Needs chrome.tabs (panel, worker). */
export function tabPageReader(tabId: number): PageReader {
  const message = (url: string): PageMessage => ({ type: 'FETCH_IMAGE', url });
  return (url) =>
    chrome.tabs.sendMessage<PageMessage, string | null>(tabId, message(url), { frameId: 0 });
}
