import { batch, effect } from '@preact/signals';
import scannerFile from '../../content/scanner.ts?iife';
import { SCAN_PORT } from '../../shared/messages.ts';
import type { PanelMessage, ScanMessage } from '../../shared/messages.ts';
import { resetGallery, selected } from './gallery.ts';
import { settingsReady } from './settings.ts';
import { duplicates, images, page, progress, settings, status, unavailable } from './store.ts';
import type { Unavailable } from './store.ts';
import { getTargetTab, isScannable, pageKey, unavailableReason } from './tab.ts';

/** Increases with every scan, so late replies from an older one are ignored. */
let currentRun = 0;
let port: chrome.runtime.Port | null = null;
let tabId: number | null = null;
/** The "Always get the original resolution" setting of the current scan. */
let scannedWith = true;

/** The tab whose images are listed. */
export const scannedTab = () => tabId;

function apply(message: ScanMessage): void {
  if (message.type === 'SCAN_ITEM') {
    // An image seen again arrives with updated details and replaces the earlier one.
    const index = images.value.findIndex((image) => image.id === message.image.id);
    images.value =
      index === -1 ? [...images.value, message.image] : images.value.with(index, message.image);
  } else if (message.type === 'SCAN_PROGRESS') {
    batch(() => {
      progress.value = { checked: message.checked, total: message.total };
      duplicates.value = message.duplicates;
    });
  } else if (message.type === 'SCAN_UNSUPPORTED') {
    giveUp('pdf');
  } else if (message.type === 'SCAN_DONE') {
    batch(() => {
      duplicates.value = message.duplicates;
      status.value = 'done';
    });
  }
}

function giveUp(reason: Unavailable): void {
  batch(() => {
    unavailable.value = reason;
    status.value = 'unavailable';
  });
}

export function stopScan(): void {
  currentRun++;
  port?.disconnect();
  port = null;
}

/**
 * Chrome also reports a load when only a frame (an ad, an embed) finished. The results stay
 * valid, and the selection is kept, while the scanned document is connected at the same address.
 */
export function rescanIfPageChanged(url: string | undefined): void {
  if (port && url !== undefined && pageKey(url) === pageKey(page.peek().url)) return;
  void startScan();
}

/** Rescans if another tab or page is now in view, or the scanned document is gone. */
export async function rescanIfOutdated(): Promise<void> {
  const tab = await getTargetTab();
  if (tab?.id === tabId) rescanIfPageChanged(tab?.url);
  else void startScan();
}

export async function startScan(): Promise<void> {
  stopScan();
  const run = currentRun;
  batch(() => {
    images.value = [];
    duplicates.value = 0;
    progress.value = { checked: 0, total: 0 };
    status.value = 'scanning';
    resetGallery();
  });

  const tab = await getTargetTab();
  if (run !== currentRun) return;
  page.value = { url: tab?.url ?? '', iconUrl: tab?.favIconUrl };
  tabId = tab?.id ?? null;
  if (tab?.id === undefined || !isScannable(tab.url)) {
    giveUp('restricted');
    return;
  }

  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: [scannerFile] });
  } catch {
    // Chrome refuses injection on error pages, the Web Store and unapproved file: URLs.
    if (run === currentRun) giveUp(unavailableReason(tab.url));
    return;
  }
  await settingsReady;
  if (run !== currentRun) return;

  const connection = chrome.tabs.connect(tab.id, { name: SCAN_PORT, frameId: 0 });
  port = connection;
  scannedWith = settings.peek().alwaysOriginal;
  connection.onMessage.addListener((message: ScanMessage) => {
    if (run === currentRun) apply(message);
  });
  connection.onDisconnect.addListener(() => {
    // Reading lastError marks it as handled.
    const failed = chrome.runtime.lastError !== undefined;
    if (run !== currentRun) return;
    port = null;
    if (status.value !== 'scanning') return;
    if (failed) giveUp(unavailableReason(page.peek().url));
    else status.value = 'done';
  });
  connection.postMessage({
    type: 'SCAN_START',
    options: { alwaysOriginal: scannedWith },
  } satisfies PanelMessage);
  highlight();
}

/** Outlines the selected images on the page. Disconnecting removes the outlines. */
function highlight(): void {
  const ids = [...selected.value];
  port?.postMessage({ type: 'HIGHLIGHT', ids } satisfies PanelMessage);
}

/** Rescans when a setting that changes what a scan finds is switched. */
export function watchScanSettings(): () => void {
  return effect(() => {
    const { alwaysOriginal } = settings.value;
    if (port && alwaysOriginal !== scannedWith) void startScan();
  });
}

/** Keeps the page's outlines in step with the selection. */
export function watchSelection(): () => void {
  return effect(highlight);
}
