import { describe, expect, it } from 'vitest';
import {
  fileName,
  folderPath,
  originalName,
  sanitize,
  siteName,
} from '../../src/shared/filename.ts';
import type { NameValues } from '../../src/shared/filename.ts';

const values = (over: Partial<NameValues> = {}): NameValues => ({
  site: 'unsplash.com',
  index: 1,
  total: 12,
  width: 5472,
  height: 3648,
  original: 'photo-1501785888041',
  alt: 'Snow-covered ridge at sunrise',
  date: new Date(2026, 0, 5, 23, 30),
  ...over,
});

describe('fileName', () => {
  it('fills the default pattern', () => {
    expect(fileName('{site}-{index}-{width}x{height}', values(), 'jpg')).toBe(
      'unsplash.com-01-5472x3648.jpg',
    );
  });

  it.each([
    ['{site}', 'unsplash.com'],
    ['{index}', '01'],
    ['{width}', '5472'],
    ['{height}', '3648'],
    ['{original}', 'photo-1501785888041'],
    ['{alt}', 'Snow-covered ridge at sunrise'],
    ['{date}', '2026-01-05'],
  ])('fills %s', (pattern, expected) => {
    expect(fileName(pattern, values(), 'png')).toBe(`${expected}.png`);
  });

  it('pads the index to the size of the batch, at least two digits', () => {
    expect(fileName('{index}', values({ index: 7, total: 7 }), 'jpg')).toBe('07.jpg');
    expect(fileName('{index}', values({ index: 7, total: 120 }), 'jpg')).toBe('007.jpg');
  });

  it('keeps unknown tokens as text', () => {
    expect(fileName('{nope}-{index}', values(), 'jpg')).toBe('{nope}-01.jpg');
    expect(fileName('{constructor}', values(), 'jpg')).toBe('{constructor}.jpg');
  });

  it('drops the separator next to an empty value', () => {
    const empty = values({ alt: '' });
    expect(fileName('{site}-{alt}-{index}', empty, 'jpg')).toBe('unsplash.com-01.jpg');
    expect(fileName('{alt}-{index}', empty, 'jpg')).toBe('01.jpg');
    expect(fileName('{index}_{alt}', empty, 'jpg')).toBe('01.jpg');
  });

  it('falls back when nothing is left', () => {
    expect(fileName('{alt}', values({ alt: '  ', index: 3 }), 'jpg')).toBe('image-3.jpg');
    expect(fileName('...', values({ index: 3 }), 'jpg')).toBe('image-3.jpg');
  });

  it('cannot be used to leave the folder', () => {
    expect(fileName('{alt}', values({ alt: '../../etc/passwd' }), 'jpg')).toBe(
      '-..-etc-passwd.jpg',
    );
  });

  it('trims the whole name to 120 characters', () => {
    const name = fileName('{alt}', values({ alt: 'a'.repeat(400) }), 'jpg');
    expect(name).toHaveLength(120);
    expect(name.endsWith('.jpg')).toBe(true);
  });

  it('also respects the file system’s byte limit without splitting characters', () => {
    const name = fileName('{alt}', values({ alt: '🦊'.repeat(200) }), 'png');
    expect(new TextEncoder().encode(name).length).toBeLessThanOrEqual(244);
    expect(name).toMatch(/^(🦊)+\.png$/u);
  });
});

describe('sanitize', () => {
  it('replaces every forbidden character', () => {
    expect(sanitize('a/b\\c?d%e*f:g|h"i<j>k~l')).toBe('a-b-c-d-e-f-g-h-i-j-k-l');
    expect(sanitize('one???two')).toBe('one-two');
  });

  it('removes control and invisible formatting characters', () => {
    expect(sanitize('a\u0000b‮c')).toBe('a-b-c');
    expect(sanitize('line\none')).toBe('line-one');
  });

  it('avoids hidden, dotted and reserved names', () => {
    expect(sanitize('.hidden')).toBe('hidden');
    expect(sanitize('name. . ')).toBe('name');
    expect(sanitize('CON')).toBe('_CON');
    expect(sanitize('lpt1.photo')).toBe('_lpt1.photo');
    expect(sanitize('console')).toBe('console');
  });
});

describe('folderPath', () => {
  it('builds Pluck/{site}', () => {
    expect(folderPath('Pluck/{site}', values())).toBe('Pluck/unsplash.com');
  });

  it('drops empty and traversing segments', () => {
    expect(folderPath('/Pluck//../{site}/.', values())).toBe('Pluck/unsplash.com');
  });
});

describe('siteName and originalName', () => {
  it('uses the host without www', () => {
    expect(siteName('https://www.unsplash.com/s/photos')).toBe('unsplash.com');
    expect(siteName('http://localhost:4173/x')).toBe('localhost');
    expect(siteName('file:///Users/me/page.html')).toBe('local');
    expect(siteName('')).toBe('local');
  });

  it('reads the source file name', () => {
    expect(originalName('https://a.test/p/Red%20fox.jpg?w=2#x')).toBe('Red fox');
    expect(originalName('https://a.test/photo-1501?q=100')).toBe('photo-1501');
    expect(originalName('https://a.test/bad%E0%A4%A.png')).toBe('bad%E0%A4%A');
    expect(originalName('https://a.test/')).toBe('image');
    expect(originalName('data:image/png;base64,AAAA')).toBe('image');
  });
});
