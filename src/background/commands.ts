/* Keyboard shortcuts. Alt+Shift+P opens the panel by itself, through _execute_action. */
import { DOWNLOAD_ALL_KEY } from '../shared/intents.ts';
import type { DownloadAllIntent } from '../shared/intents.ts';

export async function handleCommand(command: string, tab?: chrome.tabs.Tab): Promise<void> {
  if (command !== 'download-all' || tab?.windowId === undefined) return;
  // Must be asked for before anything is awaited, while the key press still counts.
  const opened = chrome.sidePanel.open({ windowId: tab.windowId });
  const intent: DownloadAllIntent = { windowId: tab.windowId, at: Date.now() };
  await chrome.storage.session.set({ [DOWNLOAD_ALL_KEY]: intent });
  await opened;
}

export function listenForCommands(): void {
  chrome.commands.onCommand.addListener((command, tab) => {
    handleCommand(command, tab).catch((error: unknown) => {
      console.warn('Pluck: the shortcut failed', error);
    });
  });
}
