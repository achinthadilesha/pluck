// Injected into the page by the side panel (built as a single classic script).
import { SCAN_PORT } from '../shared/messages.ts';
import type { PanelMessage, ScanMessage } from '../shared/messages.ts';
import { createHighlighter } from './highlight.ts';
import { installPageFetch } from './pageFetch.ts';
import { loadSize, toDataUrl } from './probe.ts';
import { replaceListener } from './replaceListener.ts';
import { createScanSession } from './scan.ts';
import { pageVerifier } from './verifier.ts';

const verify = pageVerifier();

function onConnect(port: chrome.runtime.Port): void {
  if (port.name !== SCAN_PORT) return;
  const abort = new AbortController();
  const highlighter = createHighlighter();
  let session: ReturnType<typeof createScanSession> | undefined;
  let wanted: string[] = [];

  const emit = (message: ScanMessage) => {
    if (abort.signal.aborted) return;
    port.postMessage(message);
    // An image selected before it was found, or shown by a new element.
    if (message.type === 'SCAN_ITEM' && wanted.includes(message.image.id)) mark();
  };
  const mark = () => highlighter.show(session?.elementsFor(wanted) ?? []);

  port.onDisconnect.addListener(() => {
    abort.abort();
    highlighter.clear();
  });
  port.onMessage.addListener((message: PanelMessage) => {
    if (message.type === 'HIGHLIGHT') {
      wanted = message.ids;
      mark();
      return;
    }
    if (document.contentType === 'application/pdf') {
      emit({ type: 'SCAN_UNSUPPORTED' });
      return;
    }
    session = createScanSession(emit, abort.signal, {
      verify,
      loadSize,
      // The side panel cannot open the page's blob: URLs, so they are copied into data: URLs.
      blobToDataUrl: toDataUrl,
      upgrade: message.options.alwaysOriginal,
    });
    void session.run();
  });
}

installPageFetch();
// The panel injects this on every scan, so replace the previous listener instead of adding one.
replaceListener('scanner', () => {
  chrome.runtime.onConnect.addListener(onConnect);
  return () => chrome.runtime.onConnect.removeListener(onConnect);
});
