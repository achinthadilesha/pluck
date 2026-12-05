import { stripJpegMetadata } from './exif.ts';
import { decode } from './raster.ts';
import type { EncodeNote, EncodeOptions, Encoded, Extension, SourceImage } from './types.ts';

const EXTENSIONS: Record<string, Extension> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
};

/** The file in its own format, for the hover button's "Download original". */
export async function toOriginal(source: SourceImage, options: EncodeOptions): Promise<Encoded> {
  const notes: EncodeNote[] = [];
  let bytes = source.bytes;
  if (source.mime === 'image/jpeg' && options.stripMetadata) {
    const stripped = stripJpegMetadata(bytes);
    if (stripped) bytes = stripped;
    else notes.push('metadata-kept');
  }
  // Decoding gives the size and proves the file is a picture.
  const drawable = await decode(source);
  const { w, h } = drawable.size;
  drawable.release();
  return {
    blob: new Blob([bytes], { type: source.mime }),
    extension: EXTENSIONS[source.mime] ?? 'png',
    width: w,
    height: h,
    notes,
  };
}
