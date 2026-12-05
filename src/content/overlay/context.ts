/* Tells the service worker which image the right-click menu was opened on. */
import { isMessage } from '../../shared/messages.ts';
import type { PageMessage } from '../../shared/messages.ts';
import { loadSettings } from '../../shared/settings.ts';
import type { FoundImage } from '../../shared/types.ts';
import type { Verify } from '../verify.ts';
import { resolveImageElement } from './resolveElement.ts';

export function installContextMenu(verify: Verify): () => void {
  let clicked: EventTarget | undefined;
  const remember = (event: Event) => {
    clicked = event.composedPath()[0];
  };

  const find = (srcUrl: string): HTMLImageElement | null => {
    const shows = (image: HTMLImageElement) => image.currentSrc === srcUrl || image.src === srcUrl;
    if (clicked instanceof HTMLImageElement && shows(clicked)) return clicked;
    return [...document.images].find(shows) ?? null;
  };

  const onMessage = (
    message: unknown,
    sender: chrome.runtime.MessageSender,
    sendResponse: (image: FoundImage | null) => void,
  ): boolean => {
    if (sender.id !== chrome.runtime.id) return false;
    if (
      !isMessage<PageMessage, 'RESOLVE_CONTEXT'>(message, 'RESOLVE_CONTEXT', { srcUrl: 'string' })
    ) {
      return false;
    }
    const image = find(message.srcUrl);
    if (!image) {
      sendResponse(null);
      return false;
    }
    void loadSettings()
      .then(({ alwaysOriginal }) => resolveImageElement(image, verify, alwaysOriginal))
      .then(sendResponse, () => sendResponse(null));
    return true;
  };

  document.addEventListener('contextmenu', remember, true);
  chrome.runtime.onMessage.addListener(onMessage);
  return () => {
    document.removeEventListener('contextmenu', remember, true);
    chrome.runtime.onMessage.removeListener(onMessage);
  };
}
