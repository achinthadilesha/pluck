/** chrome.storage.session keys the service worker uses to hand requests to the side panel. */
export const OPEN_IMAGE_KEY = 'openImage';

export interface OpenImageIntent {
  tabId: number;
  /** The image URL Chrome reported for the right-clicked element. */
  url: string;
}

export const DOWNLOAD_ALL_KEY = 'downloadAll';

export interface DownloadAllIntent {
  windowId: number;
  /** When the shortcut was pressed; old requests are ignored. */
  at: number;
}

/** Long enough for the panel to open and scan. */
export const INTENT_LIFETIME_MS = 60_000;
