import type { ExportOptions } from './exportOptions.ts';
import type { FoundImage, SaveFormat } from './types.ts';

/** Port the side panel opens to the scanner in the page. */
export const SCAN_PORT = 'pluck-scan';

export interface ScanOptions {
  /** Look for larger versions, rather than listing what the page shows. */
  alwaysOriginal: boolean;
}

/** Side panel → content script. HIGHLIGHT outlines the selected images on the page. */
export type PanelMessage =
  { type: 'SCAN_START'; options: ScanOptions } | { type: 'HIGHLIGHT'; ids: string[] };

/** Content script → side panel. */
export type ScanMessage =
  | { type: 'SCAN_PROGRESS'; found: number; checked: number; total: number; duplicates: number }
  | { type: 'SCAN_ITEM'; image: FoundImage }
  | { type: 'SCAN_DONE'; duplicates: number }
  /** The document is one Pluck cannot read, such as the PDF viewer. */
  | { type: 'SCAN_UNSUPPORTED' };

/** What the hover button and the context menu can save. */
export type PageFormat = SaveFormat | 'ORIGINAL';

/** Content script and offscreen page → service worker. */
export type WorkerMessage =
  /** Read an image file's type and size. Reply: ProbeResult or null. */
  | { type: 'PROBE'; url: string }
  /** Save one image from the hover button. Reply: boolean. */
  | { type: 'DOWNLOAD'; image: FoundImage; format: PageFormat }
  /** The offscreen page needs a file read by a tab. Reply: data: URL or null. */
  | { type: 'PAGE_FETCH'; tabId: number; url: string };

/** Service worker → offscreen page. */
export type OffscreenMessage =
  | {
      type: 'OFFSCREEN_PRODUCE';
      image: FoundImage;
      format: PageFormat;
      options: ExportOptions;
      pageUrl: string;
      tabId: number | null;
    }
  | { type: 'OFFSCREEN_RELEASE'; blobUrl: string };

/** The reply to OFFSCREEN_PRODUCE; null when the file could not be made. */
export type ProducedFile = { blobUrl: string; path: string } | null;

/** Side panel or service worker → content script. */
export type PageMessage =
  /** Read a file as the page. Reply: data: URL or null. */
  | { type: 'FETCH_IMAGE'; url: string }
  /** Resolve the image that was right-clicked. Reply: FoundImage or null. */
  | { type: 'RESOLVE_CONTEXT'; srcUrl: string };

/** Checks that a runtime message is one of the given kinds, with the fields that kind needs. */
export function isMessage<M extends { type: string }, T extends M['type']>(
  value: unknown,
  type: T,
  fields: Record<string, 'string' | 'number' | 'object'> = {},
): value is Extract<M, { type: T }> {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    record['type'] === type &&
    Object.entries(fields).every(
      ([name, kind]) => typeof record[name] === kind && record[name] !== null,
    )
  );
}

/** URLs that Pluck is willing to read on request. */
export const isReadableUrl = (url: string) => /^(https?|data|blob):/i.test(url);
