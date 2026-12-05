import { listenForCommands } from './commands.ts';
import { listenForContextMenu } from './contextMenus.ts';
import { listenForPageDownloads } from './downloads.ts';
import { listenForProbes } from './probe.ts';

// The toolbar icon (and Alt+Shift+P) opens the side panel.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((error: unknown) => {
  console.error('Pluck: could not set the side panel behavior', error);
});

listenForProbes();
listenForPageDownloads();
listenForContextMenu();
listenForCommands();
