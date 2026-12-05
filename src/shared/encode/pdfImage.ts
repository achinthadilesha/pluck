/* Gets one source file ready to be placed in a PDF. */
import { readOrientation, stripJpegMetadata } from './exif.ts';
import type { PdfImage } from './pdf.ts';
import { decode, draw } from './raster.ts';
import { isAnimated } from './sniff.ts';
import type { EncodeNote, SourceImage } from './types.ts';

/** Other formats above this many pixels are stored as JPEG, to keep the PDF a sane size. */
export const JPEG_ABOVE_PIXELS = 25_000_000;

export interface PdfImageOptions {
  stripMetadata: boolean;
  jpegQuality: number;
  jpegBackground: string;
}

export interface PreparedImage {
  image: PdfImage;
  notes: EncodeNote[];
}

/** JPEG and PNG files are embedded as they are; everything else is converted first. */
export async function preparePdfImage(
  source: SourceImage,
  options: PdfImageOptions,
): Promise<PreparedImage> {
  const notes: EncodeNote[] = [];
  if (isAnimated(source.bytes, source.mime)) notes.push('first-frame');

  if (source.mime === 'image/jpeg' || source.mime === 'image/png') {
    const jpeg = source.mime === 'image/jpeg';
    let bytes = source.bytes;
    if (jpeg && options.stripMetadata) {
      const stripped = stripJpegMetadata(bytes);
      if (stripped) bytes = stripped;
      else notes.push('metadata-kept');
    }
    const bitmap = await createImageBitmap(new Blob([source.bytes], { type: source.mime }));
    const { width, height } = bitmap;
    bitmap.close();
    const orientation = jpeg ? readOrientation(source.bytes) : 1;
    return {
      image: { bytes, kind: jpeg ? 'jpg' : 'png', width, height, orientation },
      notes,
    };
  }

  const drawable = await decode(source);
  try {
    const { w, h } = drawable.size;
    const asJpeg = w * h > JPEG_ABOVE_PIXELS;
    const blob = asJpeg
      ? await draw(drawable, 'image/jpeg', {
          quality: options.jpegQuality / 100,
          background: options.jpegBackground,
        })
      : await draw(drawable, 'image/png');
    if (drawable.downscaled) notes.push('downscaled');
    if (asJpeg) notes.push('jpeg-in-pdf');
    return {
      image: {
        bytes: new Uint8Array(await blob.arrayBuffer()),
        kind: asJpeg ? 'jpg' : 'png',
        width: w,
        height: h,
        orientation: 1,
      },
      notes,
    };
  } finally {
    drawable.release();
  }
}
