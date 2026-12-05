import type { FoundImage } from '../types.ts';

/** Typical JPEG bytes per pixel at some quality settings, for photographs. */
const BYTES_PER_PIXEL: readonly (readonly [number, number])[] = [
  [60, 0.1],
  [75, 0.15],
  [85, 0.22],
  [92, 0.33],
  [100, 0.85],
];

function bytesPerPixel(quality: number): number {
  let [fromQ, fromB] = BYTES_PER_PIXEL[0] ?? [60, 0.1];
  for (const [q, b] of BYTES_PER_PIXEL) {
    if (quality <= q) {
      return q === fromQ ? b : fromB + ((b - fromB) * (quality - fromQ)) / (q - fromQ);
    }
    [fromQ, fromB] = [q, b];
  }
  return fromB;
}

/** The "≈ 9.8 MB total" under the quality slider: a guess, except for files kept as they are. */
export function estimateJpegBytes(
  images: readonly FoundImage[],
  quality: number,
  keepOriginal: boolean,
): number {
  return images.reduce((sum, image) => {
    if (keepOriginal && image.mime === 'image/jpeg' && image.bytes !== undefined) {
      return sum + image.bytes;
    }
    return sum + image.natural.w * image.natural.h * bytesPerPixel(quality);
  }, 0);
}
