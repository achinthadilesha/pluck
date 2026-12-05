import { stripJpegMetadata } from './exif.ts';
import { decode, draw } from './raster.ts';
import type { EncodeNote, EncodeOptions, Encoded, SourceImage } from './types.ts';

/** A JPEG source is saved as it is (minus metadata, if asked); anything else is converted. */
export async function toJpeg(source: SourceImage, options: EncodeOptions): Promise<Encoded> {
  if (source.mime === 'image/jpeg' && options.keepOriginalWhenMatching) {
    const notes: EncodeNote[] = [];
    let bytes = source.bytes;
    if (options.stripMetadata) {
      const stripped = stripJpegMetadata(bytes);
      if (stripped) bytes = stripped;
      else notes.push('metadata-kept');
    }
    // Decoding proves the file is whole and gives the size it displays at.
    const bitmap = await createImageBitmap(new Blob([source.bytes], { type: source.mime }));
    const { width, height } = bitmap;
    bitmap.close();
    const blob = new Blob([bytes], { type: 'image/jpeg' });
    return { blob, extension: 'jpg', width, height, notes };
  }

  const drawable = await decode(source);
  try {
    const blob = await draw(drawable, 'image/jpeg', {
      quality: options.jpegQuality / 100,
      background: options.jpegBackground,
    });
    return {
      blob,
      extension: 'jpg',
      width: drawable.size.w,
      height: drawable.size.h,
      notes: drawable.downscaled ? ['downscaled'] : [],
    };
  } finally {
    drawable.release();
  }
}
