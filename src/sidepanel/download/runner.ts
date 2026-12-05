import { outputName, pathIn, archiveName } from '../../shared/download/naming.ts';
import type { Naming } from '../../shared/download/naming.ts';
import { keepsOriginal } from '../../shared/encode/index.ts';
import { isCombinedPdf } from '../../shared/exportOptions.ts';
import type { PdfImage } from '../../shared/encode/pdf.ts';
import type { Encoded, SourceImage } from '../../shared/encode/types.ts';
import type { ZipEntry } from '../../shared/encode/zip.ts';
import type { ExportOptions, Packaging } from '../../shared/exportOptions.ts';
import { forEachLimit } from '../../shared/pool.ts';
import type { FoundImage } from '../../shared/types.ts';
import type { DownloadItem } from './types.ts';

export const PARALLEL_DOWNLOADS = 4;
/** Share of an item's progress bar that fetching fills, and where processing leaves it. */
const FETCH_SHARE = 0.9;
const READY = 0.95;

export interface DownloadTools {
  fetchSource: (
    image: FoundImage,
    onProgress: (fraction: number) => void,
    signal: AbortSignal,
  ) => Promise<SourceImage>;
  encode: (source: SourceImage, options: ExportOptions, combined: boolean) => Promise<Encoded>;
  save: (blob: Blob, path: string, signal: AbortSignal) => Promise<number>;
  zip: (entries: ZipEntry[], signal: AbortSignal) => Promise<Blob>;
  pdf: (pages: PdfImage[], options: ExportOptions['pdf']) => Promise<Uint8Array<ArrayBuffer>>;
}

export function createItem(
  naming: Naming,
  image: FoundImage,
  index: number,
  extension: string,
): DownloadItem {
  const size = { width: image.natural.w, height: image.natural.h };
  return {
    image,
    index,
    fileName: outputName(naming, image, index, size, extension),
    phase: 'waiting',
    progress: 0,
    sourceBytes: image.bytes ?? 0,
    savedBytes: 0,
    downloadId: null,
    notes: [],
  };
}

export interface RunContext {
  naming: Naming;
  options: ExportOptions;
  packaging: Packaging;
  tools: DownloadTools;
  signal: AbortSignal;
  update: (index: number, change: Partial<DownloadItem>) => void;
  /** The single file is being assembled from all the processed images. */
  onBundling: () => void;
}

interface Part {
  item: DownloadItem;
  name: string;
  encoded: Encoded;
}

export interface RunResult {
  /** Size of the combined PDF or .zip, when one was saved. */
  bundleBytes: number | null;
}

async function processOne(item: DownloadItem, context: RunContext): Promise<Part> {
  const { naming, options, packaging, tools, signal, update } = context;
  const change = (patch: Partial<DownloadItem>) => update(item.index, patch);

  change({ phase: 'fetching' });
  const source = await tools.fetchSource(
    item.image,
    (fraction) => change({ progress: fraction * FETCH_SHARE }),
    signal,
  );
  signal.throwIfAborted();
  change({
    phase: keepsOriginal(source.mime, options) ? 'saving' : 'converting',
    progress: FETCH_SHARE,
    sourceBytes: source.bytes.length,
  });

  const encoded = await tools.encode(source, options, isCombinedPdf(packaging));
  signal.throwIfAborted();
  // Named after what is actually saved, which may differ in size from what was scanned.
  const name = outputName(naming, item.image, item.index, encoded, encoded.extension);
  return { item, name, encoded };
}

async function saveBundle(parts: Part[], context: RunContext): Promise<number> {
  const { naming, options, packaging, tools, signal, update } = context;
  context.onBundling();
  const ordered = [...parts].sort((a, b) => a.item.index - b.item.index);
  const first = ordered[0] as Part;

  let blob: Blob;
  let name: string;
  if (isCombinedPdf(packaging)) {
    const pages = ordered.flatMap((part) => (part.encoded.page ? [part.encoded.page] : []));
    const pdf = new Blob([await tools.pdf(pages, options.pdf)], { type: 'application/pdf' });
    // Named by the pattern, using the first image: what the preview line shows.
    const pdfName = outputName(naming, first.item.image, 1, first.encoded, 'pdf');
    if (packaging === 'pdf') {
      blob = pdf;
      name = pdfName;
    } else {
      blob = await tools.zip([{ name: pdfName, blob: pdf }], signal);
      name = archiveName(naming);
    }
  } else {
    blob = await tools.zip(
      ordered.map((part) => ({ name: part.name, blob: part.encoded.blob })),
      signal,
    );
    name = archiveName(naming);
  }
  signal.throwIfAborted();
  const downloadId = await tools.save(blob, pathIn(naming, name), signal);
  for (const part of ordered) {
    update(part.item.index, { phase: 'saved', progress: 1, downloadId });
  }
  return blob.size;
}

/** Saves every item, a few at a time. One failure does not stop the others. */
export async function runDownloads(
  items: readonly DownloadItem[],
  context: RunContext,
): Promise<RunResult> {
  const { naming, packaging, tools, signal, update } = context;
  const parts: Part[] = [];
  const failed = () => (signal.aborted ? 'cancelled' : 'failed');

  await forEachLimit(items, PARALLEL_DOWNLOADS, async (item) => {
    try {
      signal.throwIfAborted();
      const part = await processOne(item, context);
      const { encoded, name } = part;
      const done = { fileName: name, notes: encoded.notes, savedBytes: encoded.blob.size };

      if (packaging !== 'files') {
        parts.push(part);
        update(item.index, { ...done, phase: 'ready', progress: READY });
        return;
      }
      update(item.index, { fileName: name, phase: 'saving' });
      const downloadId = await tools.save(encoded.blob, pathIn(naming, name), signal);
      update(item.index, { ...done, phase: 'saved', progress: 1, downloadId });
    } catch (error) {
      if (!signal.aborted) console.warn('Pluck: could not save', item.image.resolvedUrl, error);
      update(item.index, { phase: failed() });
    }
  });

  if (parts.length === 0) return { bundleBytes: null };
  try {
    signal.throwIfAborted();
    return { bundleBytes: await saveBundle(parts, context) };
  } catch (error) {
    if (!signal.aborted) console.warn('Pluck: could not save the combined file', error);
    for (const part of parts) update(part.item.index, { phase: failed() });
    return { bundleBytes: null };
  }
}
