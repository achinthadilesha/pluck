/* The numbers and sentences on the Downloading and Done screens. */
import type { Packaging } from '../../shared/exportOptions.ts';
import { formatDimensions } from '../../shared/format.ts';
import type { SaveFormat } from '../../shared/types.ts';
import { isActive, isDone } from './types.ts';
import type { DownloadItem } from './types.ts';

export interface Overall {
  saved: number;
  loadedBytes: number;
  totalBytes: number;
  /** 0–1, weighted by file size. */
  fraction: number;
}

export function overallProgress(items: readonly DownloadItem[]): Overall {
  const known = items.filter((item) => item.sourceBytes > 0);
  const totalBytes = known.reduce((sum, item) => sum + item.sourceBytes, 0);
  const loadedBytes = known.reduce((sum, item) => sum + item.sourceBytes * item.progress, 0);
  // Files of unknown size count as an average one.
  const average = known.length > 0 ? totalBytes / known.length : 1;
  let done = 0;
  let all = 0;
  for (const item of items) {
    const weight = item.sourceBytes || average;
    all += weight;
    // A failed file will not progress further.
    done += weight * (item.phase === 'failed' ? 1 : item.progress);
  }
  return {
    // Images bound for a PDF or .zip count as soon as they are processed.
    saved: items.filter((item) => isDone(item.phase)).length,
    loadedBytes,
    totalBytes,
    fraction: all > 0 ? done / all : 0,
  };
}

function timeLeft(elapsedMs: number, fraction: number): string | null {
  // Too early to guess.
  if (elapsedMs < 1000 || fraction <= 0.02) return null;
  const seconds = Math.round((elapsedMs / fraction - elapsedMs) / 1000);
  if (seconds < 1) return 'almost done';
  if (seconds < 60) return `about ${seconds} ${seconds === 1 ? 'second' : 'seconds'} left`;
  const minutes = Math.round(seconds / 60);
  return `about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} left`;
}

function activity(items: readonly DownloadItem[], format: SaveFormat): string {
  if (format === 'PDF') return 'Preparing PDF pages';
  const active = items.filter((item) => isActive(item.phase));
  const mime = format === 'PNG' ? 'image/png' : 'image/jpeg';
  const converting = active.some((item) => item.image.mime !== mime);
  return converting ? `Converting to ${format}` : 'Saving originals';
}

/** "Converting to JPEG · about 8 seconds left" */
export function statusLine(
  items: readonly DownloadItem[],
  format: SaveFormat,
  elapsedMs: number,
  /** Set while the single combined file is being written. */
  bundling: Packaging | null = null,
): string {
  if (bundling === 'pdf') return 'Creating the PDF…';
  if (bundling === 'zip' || bundling === 'pdf-zip') return 'Creating the .zip…';
  const doing = activity(items, format);
  const left = timeLeft(elapsedMs, overallProgress(items).fraction);
  return left ? `${doing} · ${left}` : doing;
}

export interface Notice {
  /** The bold first sentence. */
  title: string;
  detail: string;
}

const images = (count: number) => `${count} ${count === 1 ? 'image' : 'images'}`;
const wasWere = (count: number) => (count === 1 ? 'It was' : 'They were');

/** Everything the user should know that "saved" alone would hide. */
export function notices(items: readonly DownloadItem[]): Notice[] {
  const saved = items.filter((item) => item.phase === 'saved');
  const noted = (note: DownloadItem['notes'][number]) =>
    saved.filter((item) => item.notes.includes(note)).length;
  const result: Notice[] = [];

  const smaller = saved.filter((item) => item.image.upgradeFailed);
  if (smaller.length > 0) {
    const sizes = new Set(smaller.map((item) => formatDimensions(item.image.natural)));
    const size = sizes.size === 1 ? ` (${[...sizes][0]})` : '';
    result.push({
      title: `${images(smaller.length)} had no larger version.`,
      detail: `${wasWere(smaller.length)} saved at the size shown on the page${size}.`,
    });
  }

  const failed = items.filter((item) => item.phase === 'failed').length;
  if (failed > 0) {
    result.push({
      title: `${images(failed)} couldn’t be saved.`,
      detail: 'The site refused the download or the file couldn’t be read.',
    });
  }

  const downscaled = noted('downscaled');
  if (downscaled > 0) {
    result.push({
      title: `${images(downscaled)} ${downscaled === 1 ? 'was' : 'were'} scaled down.`,
      detail: `${wasWere(downscaled)} too large for the browser to convert at full size.`,
    });
  }

  const frames = noted('first-frame');
  if (frames > 0) {
    result.push({
      title: `${frames} ${frames === 1 ? 'animation was' : 'animations were'} saved as a still.`,
      detail: 'Only the first frame can be converted.',
    });
  }

  const recompressed = noted('jpeg-in-pdf');
  if (recompressed > 0) {
    result.push({
      title: `${images(recompressed)} stored as JPEG in the PDF.`,
      detail: 'Above 25 megapixels, this keeps the file a sensible size.',
    });
  }

  const kept = noted('metadata-kept');
  if (kept > 0) {
    result.push({
      title: `Metadata couldn’t be removed from ${images(kept)}.`,
      detail: `${wasWere(kept)} saved with any location and camera data intact.`,
    });
  }
  return result;
}

export function doneTitle(items: readonly DownloadItem[]): string {
  const saved = items.filter((item) => item.phase === 'saved').length;
  if (saved === 0) return 'No images saved';
  return saved === items.length
    ? `${images(saved)} saved`
    : `${saved} of ${images(items.length)} saved`;
}
