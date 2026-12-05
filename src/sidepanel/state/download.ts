import { signal } from '@preact/signals';
import { createNaming } from '../../shared/download/naming.ts';
import { tabPageReader } from '../../shared/download/pageReader.ts';
import { saveFile } from '../../shared/download/save.ts';
import { createSourceFetcher } from '../../shared/download/source.ts';
import { encodeExport } from '../../shared/encode/index.ts';
import { buildPdf } from '../../shared/encode/pdf.ts';
import { buildZip } from '../../shared/encode/zip.ts';
import { packagingFor } from '../../shared/exportOptions.ts';
import type { ExportOptions, Packaging } from '../../shared/exportOptions.ts';
import type { FoundImage } from '../../shared/types.ts';
import { createItem, runDownloads } from '../download/runner.ts';
import type { DownloadItem } from '../download/types.ts';
import { goTo } from './route.ts';
import { rescanIfOutdated, scannedTab } from './scan.ts';
import { page } from './store.ts';

export interface DownloadJob {
  format: ExportOptions['format'];
  packaging: Packaging;
  /** Relative to the Downloads folder. */
  folder: string;
  items: readonly DownloadItem[];
  startedAt: number;
  bundling: boolean;
  /** Size of the combined PDF or .zip. */
  bundleBytes: number | null;
  finished: boolean;
}

/** The download being shown, if any. It stays until the user leaves the Done screen. */
export const job = signal<DownloadJob | null>(null);
let controller: AbortController | null = null;

function update(index: number, change: Partial<DownloadItem>): void {
  const current = job.peek();
  if (!current) return;
  const items = current.items.map((item) => {
    if (item.index !== index) return item;
    // Progress arrives with every network chunk; only whole percents are worth a redraw.
    const tiny =
      Object.keys(change).length === 1 &&
      change.progress !== undefined &&
      Math.floor(change.progress * 100) === Math.floor(item.progress * 100);
    return tiny ? item : { ...item, ...change };
  });
  if (items.some((item, i) => item !== current.items[i])) job.value = { ...current, items };
}

const EXTENSIONS = { PNG: 'png', JPEG: 'jpg', PDF: 'pdf' } as const;

export async function startDownload(
  images: readonly FoundImage[],
  options: ExportOptions,
): Promise<void> {
  if (job.peek() || images.length === 0) return;
  const naming = createNaming(options, page.peek().url, images.length);
  const packaging = packagingFor(options, images.length);
  const items = images.map((image, i) =>
    createItem(naming, image, i + 1, EXTENSIONS[options.format]),
  );

  const run = new AbortController();
  controller = run;
  job.value = {
    format: options.format,
    packaging,
    folder: naming.folder,
    items,
    startedAt: Date.now(),
    bundling: false,
    bundleBytes: null,
    finished: false,
  };

  const tabId = scannedTab();
  const { bundleBytes } = await runDownloads(items, {
    naming,
    options,
    packaging,
    signal: run.signal,
    update,
    onBundling: () => {
      const current = job.peek();
      if (current) job.value = { ...current, bundling: true };
    },
    tools: {
      fetchSource: createSourceFetcher(tabId === null ? null : tabPageReader(tabId)),
      encode: encodeExport,
      save: saveFile,
      zip: buildZip,
      pdf: buildPdf,
    },
  });

  const current = job.peek();
  if (!current || controller !== run) return;
  // Cancelled before anything was saved: there is nothing to report.
  if (run.signal.aborted && !current.items.some((item) => item.phase === 'saved')) closeDownload();
  else job.value = { ...current, bundling: false, bundleBytes, finished: true };
}

export function cancelDownload(): void {
  controller?.abort();
}

export function closeDownload(): void {
  controller = null;
  goTo({ name: 'gallery' });
  job.value = null;
  // The tab may have changed while the download screens were up.
  void rescanIfOutdated();
}

export function showInFolder(): void {
  const saved = job.peek()?.items.find((item) => item.downloadId !== null);
  if (saved?.downloadId != null) chrome.downloads.show(saved.downloadId);
}
