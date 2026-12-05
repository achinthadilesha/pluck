import { isMessage, isReadableUrl } from '../shared/messages.ts';
import type { PageMessage } from '../shared/messages.ts';
import { toDataUrl } from './probe.ts';
import { replaceListener } from './replaceListener.ts';

/** Downloads Pluck cannot make itself, such as files that require the page as referrer. */
function onMessage(
  message: unknown,
  sender: chrome.runtime.MessageSender,
  sendResponse: (dataUrl: string | null) => void,
): boolean {
  if (sender.id !== chrome.runtime.id) return false;
  if (!isMessage<PageMessage, 'FETCH_IMAGE'>(message, 'FETCH_IMAGE', { url: 'string' })) {
    return false;
  }
  if (!isReadableUrl(message.url)) return false;
  void toDataUrl(message.url).then(sendResponse);
  return true;
}

/** Both page scripts install this; whichever runs last is the one that answers. */
export function installPageFetch(): void {
  replaceListener('pageFetch', () => {
    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  });
}
