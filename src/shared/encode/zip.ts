import { Zip, ZipPassThrough } from 'fflate';

export interface ZipEntry {
  name: string;
  blob: Blob;
}

/** The classic .zip format, which fflate writes, cannot describe more than this. */
const MAX_ZIP_BYTES = 0xfff0_0000;
const MAX_ZIP_FILES = 0xffff;

/** "a.jpg" taken → "a (1).jpg", as Chrome numbers downloads. */
export function uniqueName(name: string, taken: ReadonlySet<string>): string {
  if (!taken.has(name)) return name;
  const dot = name.lastIndexOf('.');
  const [base, extension] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
  for (let n = 1; ; n++) {
    const candidate = `${base} (${n})${extension}`;
    if (!taken.has(candidate)) return candidate;
  }
}

/**
 * Streams the files into one archive. They are stored without compression: images and PDFs
 * are compressed already.
 */
export async function buildZip(entries: readonly ZipEntry[], signal?: AbortSignal): Promise<Blob> {
  const total = entries.reduce((sum, entry) => sum + entry.blob.size, 0);
  if (total > MAX_ZIP_BYTES || entries.length > MAX_ZIP_FILES) {
    throw new Error('Too large for one .zip file');
  }

  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let failure: Error | null = null;
  const zip = new Zip((error, chunk) => {
    if (error) failure = error;
    else chunks.push(chunk as Uint8Array<ArrayBuffer>);
  });

  const taken = new Set<string>();
  for (const entry of entries) {
    signal?.throwIfAborted();
    const name = uniqueName(entry.name, taken);
    taken.add(name);
    const file = new ZipPassThrough(name);
    zip.add(file);
    file.push(new Uint8Array(await entry.blob.arrayBuffer()), true);
  }
  zip.end();
  if (failure) throw failure;
  return new Blob(chunks, { type: 'application/zip' });
}
