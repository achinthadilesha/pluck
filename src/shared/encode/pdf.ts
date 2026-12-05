/* PDF layout and assembly (HANDOFF §6). Image data goes in as it is: nothing is re-encoded. */
import type { Settings } from '../settings.ts';
import type { Size } from '../types.ts';

/** 1 px = 0.75 pt at 96 dpi. */
export const PT_PER_PX = 0.75;
export const MARGIN_PT = { none: 0, small: 18, normal: 36 } as const;
export const PAPER_PT = { a4: { w: 595.28, h: 841.89 }, letter: { w: 612, h: 792 } } as const;
/** The largest page side PDF readers accept (200 inches). */
export const MAX_PAGE_PT = 14_400;

export interface PdfImage {
  bytes: Uint8Array;
  kind: 'jpg' | 'png';
  /** Size as displayed, after any rotation. */
  width: number;
  height: number;
  /** EXIF orientation 1–8. PDF readers ignore it, so the page placement applies it. */
  orientation: number;
}

export interface Box extends Size {
  x: number;
  y: number;
}

export interface PageLayout {
  page: Size;
  image: Box;
}

export function pageLayout(
  pixels: Size,
  pageSize: Settings['pdf']['pageSize'],
  margin: Settings['pdf']['margin'],
): PageLayout {
  const space = MARGIN_PT[margin];
  const natural = { w: pixels.w * PT_PER_PX, h: pixels.h * PT_PER_PX };

  if (pageSize === 'fit') {
    // Only the page shrinks for enormous images; their pixels are all still there.
    const room = MAX_PAGE_PT - 2 * space;
    const scale = Math.min(1, room / natural.w, room / natural.h);
    const w = natural.w * scale;
    const h = natural.h * scale;
    return {
      page: { w: w + 2 * space, h: h + 2 * space },
      image: { x: space, y: space, w, h },
    };
  }

  const paper = PAPER_PT[pageSize];
  // Each page turns to suit its image.
  const page = pixels.w > pixels.h ? { w: paper.h, h: paper.w } : { ...paper };
  const scale = Math.min((page.w - 2 * space) / natural.w, (page.h - 2 * space) / natural.h);
  const w = natural.w * scale;
  const h = natural.h * scale;
  return { page, image: { x: (page.w - w) / 2, y: (page.h - h) / 2, w, h } };
}

/** Where each corner of the stored image lands, per orientation, in a unit square. */
const ORIENTATIONS: readonly (readonly [number, number, number, number, number, number])[] = [
  [1, 0, 0, 1, 0, 0],
  [-1, 0, 0, 1, 1, 0],
  [-1, 0, 0, -1, 1, 1],
  [1, 0, 0, -1, 0, 1],
  [0, -1, -1, 0, 1, 1],
  [0, -1, 1, 0, 0, 1],
  [0, 1, 1, 0, 0, 0],
  [0, 1, -1, 0, 1, 0],
];

/** The PDF matrix [a b c d e f] that draws a stored image upright into a box. */
export function placement(
  orientation: number,
  { x, y, w, h }: Box,
): [number, number, number, number, number, number] {
  const [a, b, c, d, e, f] = ORIENTATIONS[orientation - 1] ?? [1, 0, 0, 1, 0, 0];
  return [w * a, h * b, w * c, h * d, x + w * e, y + h * f];
}

/** One page per image, in the order given. */
export async function buildPdf(
  images: readonly PdfImage[],
  { pageSize, margin }: Pick<Settings['pdf'], 'pageSize' | 'margin'>,
): Promise<Uint8Array<ArrayBuffer>> {
  // Loaded on first use, so the side panel opens without it.
  const {
    PDFDocument,
    concatTransformationMatrix,
    drawObject,
    popGraphicsState,
    pushGraphicsState,
  } = await import('pdf-lib');
  const document = await PDFDocument.create();
  document.setProducer('Pluck');
  document.setCreator('Pluck');

  for (const image of images) {
    // pdf-lib reads from the start of the underlying buffer, so give it an exact copy.
    const bytes = image.bytes.slice();
    const embedded =
      image.kind === 'jpg' ? await document.embedJpg(bytes) : await document.embedPng(bytes);
    const layout = pageLayout({ w: image.width, h: image.height }, pageSize, margin);
    const page = document.addPage([layout.page.w, layout.page.h]);
    const name = page.node.newXObject('Image', embedded.ref);
    page.pushOperators(
      pushGraphicsState(),
      concatTransformationMatrix(...placement(image.orientation, layout.image)),
      drawObject(name),
      popGraphicsState(),
    );
  }
  return new Uint8Array(await document.save());
}
