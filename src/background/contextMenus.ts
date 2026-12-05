/* "Pluck original as › PNG / JPEG / PDF / Open in Pluck panel" on images. */
import { OPEN_IMAGE_KEY } from '../shared/intents.ts';
import type { OpenImageIntent } from '../shared/intents.ts';
import { createLimiter } from '../shared/pool.ts';
import { loadSettings, watchSettings } from '../shared/settings.ts';
import type { SaveFormat } from '../shared/types.ts';
import { resolveClicked } from './contextResolve.ts';
import { downloadFromPage } from './downloads.ts';

const ROOT = 'pluck';
const OPEN = 'pluck-open';
const FORMATS: readonly SaveFormat[] = ['PNG', 'JPEG', 'PDF'];
const BADGE_MS = 4000;

const oneAtATime = createLimiter(1);

/** Creates or removes the menu, following the setting. */
export function syncContextMenu(): Promise<void> {
  return oneAtATime(async () => {
    const { contextMenu } = await loadSettings();
    await chrome.contextMenus.removeAll();
    if (!contextMenu) return;
    const add = (properties: chrome.contextMenus.CreateProperties) =>
      new Promise<void>((resolve) => {
        chrome.contextMenus.create({ contexts: ['image'], ...properties }, () => {
          void chrome.runtime.lastError;
          resolve();
        });
      });
    await add({ id: ROOT, title: 'Pluck original as' });
    for (const format of FORMATS) {
      await add({ id: `${ROOT}-${format}`, parentId: ROOT, title: format });
    }
    await add({ id: `${ROOT}-separator`, parentId: ROOT, type: 'separator' });
    await add({ id: OPEN, parentId: ROOT, title: 'Open in Pluck panel' });
  });
}

/** The toolbar icon is the only place a failed right-click download can report itself. */
async function flagFailure(tabId: number): Promise<void> {
  await chrome.action.setBadgeText({ tabId, text: '!' });
  await chrome.action.setTitle({ tabId, title: 'Pluck couldn’t save that image' });
  setTimeout(() => {
    void chrome.action.setBadgeText({ tabId, text: '' }).catch(() => {});
    void chrome.action.setTitle({ tabId, title: 'Pluck' }).catch(() => {});
  }, BADGE_MS);
}

export async function handleMenuClick(
  info: chrome.contextMenus.OnClickData,
  tab: chrome.tabs.Tab | undefined,
): Promise<void> {
  if (tab?.id === undefined || !info.srcUrl) return;
  const tabId = tab.id;

  if (info.menuItemId === OPEN) {
    // Must be asked for before anything is awaited, while the click still counts.
    const opened = chrome.sidePanel.open({ windowId: tab.windowId });
    const intent: OpenImageIntent = { tabId, url: info.srcUrl };
    await chrome.storage.session.set({ [OPEN_IMAGE_KEY]: intent });
    await opened;
    return;
  }

  const format = FORMATS.find((name) => info.menuItemId === `${ROOT}-${name}`);
  if (!format) return;
  const image = await resolveClicked(info.srcUrl, tabId, info.frameId ?? 0);
  const saved = image ? await downloadFromPage(image, format, tab) : false;
  if (!saved) await flagFailure(tabId);
}

export function listenForContextMenu(): void {
  chrome.runtime.onInstalled.addListener(() => void syncContextMenu());
  chrome.runtime.onStartup.addListener(() => void syncContextMenu());
  watchSettings(() => void syncContextMenu());
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    handleMenuClick(info, tab).catch((error: unknown) => {
      console.warn('Pluck: the menu action failed', error);
    });
  });
}
