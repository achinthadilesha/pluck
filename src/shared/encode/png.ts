import { decode, draw } from './raster.ts';
import type { EncodeOptions, Encoded, SourceImage } from './types.ts';

/** A PNG source is saved byte for byte; anything else is converted, keeping transparency. */
export async function toPng(source: SourceImage, options: EncodeOptions): Promise<Encoded> {
  if (source.mime === 'image/png' && options.keepOriginalWhenMatching) {
    const blob = new Blob([source.bytes], { type: 'image/png' });
    const bitmap = await createImageBitmap(blob);
    const { width, height } = bitmap;
    bitmap.close();
    return { blob, extension: 'png', width, height, notes: [] };
  }

  const drawable = await decode(source);
  try {
    return {
      blob: await draw(drawable, 'image/png'),
      extension: 'png',
      width: drawable.size.w,
      height: drawable.size.h,
      notes: drawable.downscaled ? ['downscaled'] : [],
    };
  } finally {
    drawable.release();
  }
}
