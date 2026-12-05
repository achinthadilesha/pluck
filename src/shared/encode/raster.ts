/* Canvas work. Needs a document, so it runs in the side panel or offscreen page. */
import { svgSize } from '../svgSize.ts';
import type { Size } from '../types.ts';
import { fitToCanvas, svgRasterSize } from './limits.ts';
import type { SourceImage } from './types.ts';

export interface Drawable {
  image: ImageBitmap | HTMLImageElement;
  /** The size to draw at, already within canvas limits. */
  size: Size;
  downscaled: boolean;
  release: () => void;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The image could not be decoded'));
    image.src = url;
  });
}

/** Gives the SVG explicit pixel dimensions, so it is drawn sharply at the target size. */
async function drawableSvg({ bytes }: SourceImage): Promise<Drawable> {
  const text = new TextDecoder().decode(bytes);
  const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
  const intrinsic = svgSize(text) ?? { w: 300, h: 150 };
  if (!root.hasAttribute('viewBox')) {
    root.setAttribute('viewBox', `0 0 ${intrinsic.w} ${intrinsic.h}`);
  }
  const wanted = svgRasterSize(intrinsic);
  const size = fitToCanvas(wanted);
  root.setAttribute('width', String(size.w));
  root.setAttribute('height', String(size.h));

  const markup = new XMLSerializer().serializeToString(root);
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
  try {
    const image = await loadImage(url);
    return { image, size, downscaled: size.w < wanted.w, release: () => {} };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Decodes a file ready for drawing. Rotation from EXIF is applied. */
export async function decode(source: SourceImage): Promise<Drawable> {
  if (source.mime === 'image/svg+xml') return drawableSvg(source);
  const image = await createImageBitmap(new Blob([source.bytes], { type: source.mime }));
  const size = fitToCanvas({ w: image.width, h: image.height });
  return {
    image,
    size,
    downscaled: size.w < image.width || size.h < image.height,
    release: () => image.close(),
  };
}

export async function draw(
  { image, size }: Drawable,
  type: 'image/png' | 'image/jpeg',
  options: { quality?: number; background?: string } = {},
): Promise<Blob> {
  const canvas = new OffscreenCanvas(size.w, size.h);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas is available');
  if (options.background) {
    context.fillStyle = options.background;
    context.fillRect(0, 0, size.w, size.h);
  }
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, size.w, size.h);
  return canvas.convertToBlob(
    options.quality === undefined ? { type } : { type, quality: options.quality },
  );
}
