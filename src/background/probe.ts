import { isMessage, isReadableUrl } from '../shared/messages.ts';
import type { WorkerMessage } from '../shared/messages.ts';
import { probeImage } from '../shared/probe.ts';

/** Reads images for the page scripts; extension fetches are not limited by CORS. */
export function listenForProbes(): void {
  chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return false;
    if (!isMessage<WorkerMessage, 'PROBE'>(message, 'PROBE', { url: 'string' })) return false;
    if (!isReadableUrl(message.url) || message.url.startsWith('blob:')) {
      sendResponse(null);
      return false;
    }
    void probeImage(message.url).then(sendResponse);
    return true;
  });
}
