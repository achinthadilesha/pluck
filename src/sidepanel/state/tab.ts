import type { Unavailable } from './store.ts';

/** End-to-end tests open the panel as a tab and name the page to scan with ?tabId=. */
function fixedTabId(): number | null {
  const value = new URLSearchParams(location.search).get('tabId');
  return value ? Number(value) : null;
}

export async function getTargetTab(): Promise<chrome.tabs.Tab | undefined> {
  const fixed = fixedTabId();
  if (fixed !== null) return chrome.tabs.get(fixed).catch(() => undefined);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

export function isScannable(url: string | undefined): url is string {
  if (!url) return false;
  if (!/^(https?|file):/i.test(url)) return false;
  return !/^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore)/i.test(url);
}

/** The reason to show when Chrome will not let the scanner into a page. */
export function unavailableReason(url: string | undefined): Unavailable {
  if (!url || !isScannable(url)) return 'restricted';
  if (/\.pdf($|[?#])/i.test(url)) return 'pdf';
  return url.startsWith('file:') ? 'file' : 'refused';
}

/** A URL without its #anchor, so following an in-page link is not a new page. Hash routes stay. */
export function pageKey(url: string): string {
  return url.replace(/#(?![/!]).*$/, '');
}

interface TabEvents {
  /** The user switched to another tab. */
  onSwitch: () => void;
  /** The tab in view finished loading something: a page, a route or only a frame. */
  onLoad: (url: string | undefined) => void;
}

export function watchTab({ onSwitch, onLoad }: TabEvents): () => void {
  const fixed = fixedTabId();
  const ownWindow = chrome.windows.getCurrent().then((w) => w.id);

  const onActivated = async ({ windowId }: { windowId: number }) => {
    if (fixed === null && windowId === (await ownWindow)) onSwitch();
  };
  const onUpdated = async (tabId: number, change: { status?: string }, tab: chrome.tabs.Tab) => {
    if (change.status !== 'complete') return;
    const isTarget =
      fixed === null ? tab.active && tab.windowId === (await ownWindow) : tabId === fixed;
    if (isTarget) onLoad(tab.url);
  };

  chrome.tabs.onActivated.addListener(onActivated);
  chrome.tabs.onUpdated.addListener(onUpdated);
  return () => {
    chrome.tabs.onActivated.removeListener(onActivated);
    chrome.tabs.onUpdated.removeListener(onUpdated);
  };
}
