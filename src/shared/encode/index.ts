import type { ExportOptions } from '../exportOptions.ts';
import { toJpeg } from './jpeg.ts';
import { toOriginal } from './original.ts';
import { buildPdf } from './pdf.ts';
import { preparePdfImage } from './pdfImage.ts';
import { toPng } from './png.ts';
import { isAnimated } from './sniff.ts';
import type { EncodeOptions, Encoded, SourceImage } from './types.ts';

const TARGET_MIME = { PNG: 'image/png', JPEG: 'image/jpeg' } as const;

/** True when the original image data is used rather than a converted copy. */
export function keepsOriginal(
  mime: string,
  options: { format: string; keepOriginalWhenMatching: boolean },
): boolean {
  if (options.format === 'ORIGINAL') return true;
  if (options.format === 'PDF') return mime === 'image/jpeg' || mime === 'image/png';
  return (
    options.keepOriginalWhenMatching &&
    mime === TARGET_MIME[options.format as keyof typeof TARGET_MIME]
  );
}

export async function encodeImage(source: SourceImage, options: EncodeOptions): Promise<Encoded> {
  if (options.format === 'ORIGINAL') return toOriginal(source, options);
  const encoded = await (options.format === 'PNG' ? toPng : toJpeg)(source, options);
  if (!keepsOriginal(source.mime, options) && isAnimated(source.bytes, source.mime)) {
    encoded.notes.push('first-frame');
  }
  return encoded;
}

/** An export of any kind. `combined` leaves PDF pages unassembled, to be joined later. */
export async function encodeExport(
  source: SourceImage,
  options: Omit<ExportOptions, 'format'> & { format: ExportOptions['format'] | 'ORIGINAL' },
  combined: boolean,
): Promise<Encoded> {
  if (options.format !== 'PDF') {
    return encodeImage(source, { ...options, format: options.format });
  }
  const { image, notes } = await preparePdfImage(source, options);
  const bytes = combined ? image.bytes.slice() : await buildPdf([image], options.pdf);
  const encoded: Encoded = {
    blob: new Blob([bytes], { type: combined ? source.mime : 'application/pdf' }),
    extension: 'pdf',
    width: image.width,
    height: image.height,
    notes,
  };
  if (combined) encoded.page = image;
  return encoded;
}
