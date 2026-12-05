import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { readOrientation } from '../../src/shared/encode/exif.ts';
import { MAX_PAGE_PT, buildPdf, pageLayout, placement } from '../../src/shared/encode/pdf.ts';
import type { PdfImage } from '../../src/shared/encode/pdf.ts';
import { buildZip, uniqueName } from '../../src/shared/encode/zip.ts';
import { unzipSync } from 'fflate';

const fixture = (name: string) =>
  new Uint8Array(readFileSync(new URL(`../fixtures/images/${name}`, import.meta.url)));

describe('pageLayout', () => {
  it('fits the page to the image at 0.75 pt per pixel', () => {
    expect(pageLayout({ w: 5472, h: 3648 }, 'fit', 'none')).toEqual({
      page: { w: 4104, h: 2736 },
      image: { x: 0, y: 0, w: 4104, h: 2736 },
    });
  });

  it.each([
    ['small', 18],
    ['normal', 36],
  ] as const)('adds a %s margin around a fitted page', (margin, space) => {
    expect(pageLayout({ w: 400, h: 200 }, 'fit', margin)).toEqual({
      page: { w: 300 + 2 * space, h: 150 + 2 * space },
      image: { x: space, y: space, w: 300, h: 150 },
    });
  });

  it('shrinks only the page of an image too large for PDF readers', () => {
    const { page, image } = pageLayout({ w: 40_000, h: 10_000 }, 'fit', 'normal');
    expect(page.w).toBe(MAX_PAGE_PT);
    expect(image.w / image.h).toBeCloseTo(4);
  });

  it.each([
    ['a4', 595.28, 841.89],
    ['letter', 612, 792],
  ] as const)('turns %s paper to suit the image', (paper, short, long) => {
    expect(pageLayout({ w: 100, h: 200 }, paper, 'none').page).toEqual({ w: short, h: long });
    expect(pageLayout({ w: 200, h: 100 }, paper, 'none').page).toEqual({ w: long, h: short });
    expect(pageLayout({ w: 100, h: 100 }, paper, 'none').page).toEqual({ w: short, h: long });
  });

  it('scales to fit inside the margins and centers, enlarging small images', () => {
    for (const size of [
      { w: 40, h: 30 },
      { w: 8000, h: 6000 },
      { w: 300, h: 3000 },
    ]) {
      const { page, image } = pageLayout(size, 'a4', 'normal');
      expect(image.w / image.h).toBeCloseTo(size.w / size.h);
      expect(image.x).toBeGreaterThanOrEqual(36 - 1e-6);
      expect(image.y).toBeGreaterThanOrEqual(36 - 1e-6);
      expect(image.x * 2 + image.w).toBeCloseTo(page.w);
      expect(image.y * 2 + image.h).toBeCloseTo(page.h);
      // Touches the margin in at least one direction.
      expect(Math.min(image.x, image.y)).toBeCloseTo(36);
    }
  });
});

describe('placement', () => {
  const box = { x: 10, y: 20, w: 300, h: 200 };
  /** Where a corner of the stored image (u right, v up) ends up. */
  const map = (orientation: number, u: number, v: number) => {
    const [a, b, c, d, e, f] = placement(orientation, box);
    return [a * u + c * v + e, b * u + d * v + f];
  };
  const TOP_LEFT = [10, 220];
  const TOP_RIGHT = [310, 220];
  const BOTTOM_LEFT = [10, 20];
  const BOTTOM_RIGHT = [310, 20];

  // Per EXIF: where the first stored row and column appear.
  it.each([
    [1, TOP_LEFT, TOP_RIGHT],
    [2, TOP_RIGHT, TOP_LEFT],
    [3, BOTTOM_RIGHT, BOTTOM_LEFT],
    [4, BOTTOM_LEFT, BOTTOM_RIGHT],
    [5, TOP_LEFT, BOTTOM_LEFT],
    [6, TOP_RIGHT, BOTTOM_RIGHT],
    [7, BOTTOM_RIGHT, TOP_RIGHT],
    [8, BOTTOM_LEFT, TOP_LEFT],
  ])('orientation %i puts the stored top corners in place', (orientation, first, second) => {
    expect(map(orientation, 0, 1)).toEqual(first);
    expect(map(orientation, 1, 1)).toEqual(second);
  });

  it('reads the orientation from a file', () => {
    expect(readOrientation(fixture('exif.jpg'))).toBe(6);
    expect(readOrientation(fixture('jpg-1.jpg'))).toBe(1);
    expect(readOrientation(new Uint8Array([1, 2]))).toBe(1);
  });
});

describe('buildPdf', () => {
  const page = (name: string, width: number, height: number): PdfImage => ({
    bytes: fixture(name),
    kind: name.endsWith('png') ? 'png' : 'jpg',
    width,
    height,
    orientation: 1,
  });

  it('makes one full-size page per image, in order', async () => {
    const bytes = await buildPdf([page('jpg-1.jpg', 1600, 1067), page('png-2.png', 800, 800)], {
      pageSize: 'fit',
      margin: 'none',
    });
    const document = await PDFDocument.load(bytes);
    expect(document.getPages().map((p) => p.getSize())).toEqual([
      { width: 1200, height: 800.25 },
      { width: 600, height: 600 },
    ]);
  });

  it('embeds JPEG data byte for byte', async () => {
    const jpeg = fixture('jpg-1.jpg');
    // A view into a larger buffer, as bytes cut from a download would be.
    const offset = new Uint8Array(jpeg.length + 7);
    offset.set(jpeg, 7);
    const bytes = await buildPdf(
      [{ ...page('jpg-1.jpg', 1600, 1067), bytes: offset.subarray(7) }],
      { pageSize: 'a4', margin: 'small' },
    );
    expect(Buffer.from(bytes).includes(Buffer.from(jpeg))).toBe(true);
  });
});

describe('buildZip', () => {
  it('stores each file unchanged, numbering repeated names', async () => {
    const data = fixture('jpg-2.jpg');
    const zip = await buildZip([
      { name: 'a.jpg', blob: new Blob([data]) },
      { name: 'a.jpg', blob: new Blob(['two']) },
      { name: 'füchs.png', blob: new Blob(['three']) },
    ]);
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));

    expect(Object.keys(files)).toEqual(['a.jpg', 'a (1).jpg', 'füchs.png']);
    expect(files['a.jpg']).toEqual(data);
    expect(new TextDecoder().decode(files['a (1).jpg'])).toBe('two');
  });

  it('numbers names with and without extensions', () => {
    expect(uniqueName('x', new Set(['x', 'x (1)']))).toBe('x (2)');
    expect(uniqueName('.hidden', new Set(['.hidden']))).toBe('.hidden (1)');
  });

  it('stops when cancelled', async () => {
    const abort = new AbortController();
    abort.abort();
    await expect(buildZip([{ name: 'a', blob: new Blob() }], abort.signal)).rejects.toThrow();
  });
});
