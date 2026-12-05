import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stripJpegMetadata } from '../../src/shared/encode/exif.ts';
import { keepsOriginal } from '../../src/shared/encode/index.ts';
import {
  MAX_CANVAS_PIXELS,
  MAX_CANVAS_SIDE,
  fitToCanvas,
  svgRasterSize,
} from '../../src/shared/encode/limits.ts';
import { isAnimated, sniffMime } from '../../src/shared/encode/sniff.ts';
import type { EncodeOptions } from '../../src/shared/encode/types.ts';

const fixture = (name: string) =>
  new Uint8Array(readFileSync(new URL(`../fixtures/images/${name}`, import.meta.url)));

const text = (value: string) => [...value].map((char) => char.charCodeAt(0));
const segment = (marker: number, body: number[]) => [
  0xff,
  marker,
  (body.length + 2) >> 8,
  (body.length + 2) & 255,
  ...body,
];

/** An EXIF block holding one orientation entry, in either byte order. */
function exif(orientation: number, little: boolean): number[] {
  const u16 = (n: number) => (little ? [n & 255, n >> 8] : [n >> 8, n & 255]);
  const u32 = (n: number) => (little ? [...u16(n), 0, 0] : [0, 0, ...u16(n)]);
  return segment(0xe1, [
    ...text('Exif\0\0'),
    ...text(little ? 'II' : 'MM'),
    ...u16(42),
    ...u32(8),
    ...u16(1),
    ...u16(0x0112),
    ...u16(3),
    ...u32(1),
    ...u16(orientation),
    0,
    0,
    ...u32(0),
    ...text('GPSDATA'),
  ]);
}

const JFIF = segment(0xe0, text('JFIF\0\x01\x01\0\0\x01\0\x01\0\0'));
const ICC = segment(0xe2, text('ICC_PROFILE\0colors'));
const XMP = segment(0xe1, text('http://ns.adobe.com/xap/1.0/\0<gps/>'));
const IPTC = segment(0xed, text('Photoshop 3.0\u00008BIM\u0004\u0004CityName'));
/** Adobe's color transform marker: needed to decode some files correctly. */
const ADOBE = segment(0xee, text('Adobe\0d\0\0\0\0\x01'));
const TABLES = segment(0xdb, [0, 1, 2, 3]);
/** Start of scan, compressed data (with a byte pattern that looks like APP1) and the end. */
const SCAN = [0xff, 0xda, 0, 4, 1, 2, 9, 0xff, 0x00, 0xff, 0xe1, 7, 0xff, 0xd9];
const jpeg = (...segments: number[][]) => new Uint8Array([0xff, 0xd8, ...segments.flat(), ...SCAN]);
const has = (bytes: Uint8Array, value: string) => Buffer.from(bytes).includes(value);

describe('stripJpegMetadata', () => {
  it('removes EXIF and XMP and leaves everything else byte for byte', () => {
    const result = stripJpegMetadata(jpeg(JFIF, exif(1, true), XMP, ICC, TABLES));
    expect(result).toEqual(jpeg(JFIF, ICC, TABLES));
  });

  it('removes the IPTC block but not the color segments beside it', () => {
    const result = stripJpegMetadata(jpeg(JFIF, ICC, IPTC, ADOBE, TABLES));
    expect(result).toEqual(jpeg(JFIF, ICC, ADOBE, TABLES));
  });

  it.each([
    [6, true],
    [8, false],
    [3, true],
  ])('keeps only the rotation %i (little-endian: %s)', (orientation, little) => {
    const result = stripJpegMetadata(jpeg(JFIF, exif(orientation, little), ICC));
    if (!result) throw new Error('not stripped');

    expect(has(result, 'GPSDATA')).toBe(false);
    // JFIF stays first, then the new 36-byte segment.
    const start = 2 + JFIF.length;
    expect([...result.subarray(start, start + 4)]).toEqual([0xff, 0xe1, 0, 34]);
    expect(result[start + 29]).toBe(orientation);
    expect(result).toHaveLength(jpeg(JFIF, ICC).length + 36);
    // Stripping again changes nothing, so the new segment reads back correctly.
    expect(stripJpegMetadata(result)).toEqual(result);
  });

  it('puts the rotation first when there is no JFIF header', () => {
    const result = stripJpegMetadata(jpeg(exif(6, true), TABLES));
    expect([...(result?.subarray(2, 4) ?? [])]).toEqual([0xff, 0xe1]);
  });

  it('copes with fill bytes before a marker', () => {
    const result = stripJpegMetadata(jpeg([0xff, ...exif(1, true)], TABLES));
    expect(result).toEqual(jpeg(TABLES));
  });

  it('ignores a nonsense orientation or a broken EXIF block', () => {
    expect(stripJpegMetadata(jpeg(exif(99, true)))).toEqual(jpeg());
    expect(stripJpegMetadata(jpeg(segment(0xe1, text('Exif\0\0II'))))).toEqual(jpeg());
  });

  it('refuses files it cannot follow, rather than guessing', () => {
    expect(stripJpegMetadata(new Uint8Array([1, 2, 3, 4]))).toBeNull();
    expect(stripJpegMetadata(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 0]))).toBeNull();
    expect(stripJpegMetadata(new Uint8Array([0xff, 0xd8, 0x12, 0x34, 0, 0]))).toBeNull();
  });

  it('works on a real file', () => {
    const original = fixture('exif.jpg');
    const result = stripJpegMetadata(original);
    if (!result) throw new Error('not stripped');
    expect(has(result, 'GPSSECRET')).toBe(false);
    expect(has(original, 'IPTCSECRET')).toBe(true);
    expect(has(result, 'IPTCSECRET')).toBe(false);
    const scan = (bytes: Uint8Array) =>
      bytes.subarray(Buffer.from(bytes).indexOf(Buffer.from([0xff, 0xda])));
    expect(scan(result)).toEqual(scan(original));
  });
});

describe('sniffMime', () => {
  it.each([
    ['jpg-1.jpg', 'image/jpeg'],
    ['png-1.png', 'image/png'],
    ['webp-1.webp', 'image/webp'],
    ['anim.gif', 'image/gif'],
    ['vector-1.svg', 'image/svg+xml'],
  ])('reads %s', (name, mime) => {
    expect(sniffMime(fixture(name))).toBe(mime);
  });

  const bytes = (value: string) => new TextEncoder().encode(value);

  it('finds SVG behind a declaration, comments and doctype', () => {
    const svg =
      '\uFEFF<?xml version="1.0"?>\n<!-- made by hand -->\n<!DOCTYPE svg PUBLIC "x" "y">\n<svg/>';
    expect(sniffMime(bytes(svg))).toBe('image/svg+xml');
  });

  it('recognizes AVIF', () => {
    expect(sniffMime(bytes('\0\0\0 ftypavif....'))).toBe('image/avif');
  });

  it('rejects web pages, even ones containing SVG', () => {
    expect(sniffMime(bytes('<!DOCTYPE html><html><svg></svg></html>'))).toBeNull();
    expect(sniffMime(bytes('Hotlinking is not allowed'))).toBeNull();
    expect(sniffMime(new Uint8Array())).toBeNull();
  });
});

describe('isAnimated', () => {
  it('tells one-frame GIFs from animations', () => {
    expect(isAnimated(fixture('anim.gif'), 'image/gif')).toBe(false);
    expect(isAnimated(fixture('frames.gif'), 'image/gif')).toBe(true);
  });

  const chunk = (type: string, length: number) => [
    0,
    0,
    0,
    length,
    ...text(type),
    ...new Array<number>(length + 4).fill(0),
  ];
  const png = (...chunks: number[][]) =>
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...chunks.flat()]);

  it('spots an animated PNG by its control chunk', () => {
    expect(isAnimated(png(chunk('IHDR', 13), chunk('acTL', 8)), 'image/png')).toBe(true);
    expect(isAnimated(png(chunk('IHDR', 13), chunk('IDAT', 4)), 'image/png')).toBe(false);
    expect(isAnimated(fixture('png-1.png'), 'image/png')).toBe(false);
  });

  it('reads the WebP animation flag and the AVIF sequence brand', () => {
    const webp = (flags: number) =>
      new Uint8Array([...text('RIFF....WEBPVP8X....'), flags, 0, 0, 0]);
    expect(isAnimated(webp(0x02), 'image/webp')).toBe(true);
    expect(isAnimated(webp(0x10), 'image/webp')).toBe(false);
    expect(isAnimated(new TextEncoder().encode('\0\0\0 ftypavis'), 'image/avif')).toBe(true);
  });
});

describe('canvas limits', () => {
  it('leaves sizes within the limits alone', () => {
    expect(fitToCanvas({ w: 16_384, h: 16_384 })).toEqual({ w: 16_384, h: 16_384 });
  });

  it.each([
    [40_000, 100],
    [100, 40_000],
    [20_000, 20_000],
  ])('scales %i × %i down to fit', (w, h) => {
    const size = fitToCanvas({ w, h });
    expect(Math.max(size.w, size.h)).toBeLessThanOrEqual(MAX_CANVAS_SIDE);
    expect(size.w * size.h).toBeLessThanOrEqual(MAX_CANVAS_PIXELS);
    // Same shape, within what whole pixels allow.
    expect(Math.abs(size.w / size.h / (w / h) - 1)).toBeLessThan(0.02);
  });

  it('draws small vectors with a 2048 px long edge and leaves large ones', () => {
    expect(svgRasterSize({ w: 24, h: 12 })).toEqual({ w: 2048, h: 1024 });
    expect(svgRasterSize({ w: 1200, h: 800 })).toEqual({ w: 2048, h: 1365 });
    expect(svgRasterSize({ w: 4000, h: 100 })).toEqual({ w: 4000, h: 100 });
  });
});

describe('keepsOriginal', () => {
  const options = (over: Partial<EncodeOptions> = {}): EncodeOptions => ({
    format: 'JPEG',
    jpegQuality: 92,
    jpegBackground: 'white',
    keepOriginalWhenMatching: true,
    stripMetadata: true,
    ...over,
  });

  it('keeps matching formats only', () => {
    expect(keepsOriginal('image/jpeg', options())).toBe(true);
    expect(keepsOriginal('image/png', options({ format: 'PNG' }))).toBe(true);
    expect(keepsOriginal('image/png', options())).toBe(false);
    expect(keepsOriginal('image/webp', options({ format: 'PNG' }))).toBe(false);
  });

  it('converts everything when the setting is off', () => {
    expect(keepsOriginal('image/jpeg', options({ keepOriginalWhenMatching: false }))).toBe(false);
  });
});
