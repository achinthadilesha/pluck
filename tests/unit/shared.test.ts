import { describe, expect, it } from 'vitest';
import { formatBytes, formatDimensions, formatPageUrl } from '../../src/shared/format.ts';
import { hashString } from '../../src/shared/hash.ts';
import { isMessage, isReadableUrl } from '../../src/shared/messages.ts';
import type { WorkerMessage } from '../../src/shared/messages.ts';
import { mimeFromUrl, toImageMime, typeLabel } from '../../src/shared/mime.ts';
import { forEachLimit, withTimeout } from '../../src/shared/pool.ts';
import { svgSize } from '../../src/shared/svgSize.ts';

describe('mime', () => {
  it('normalizes content types and rejects non-images', () => {
    expect(toImageMime('Image/JPG; charset=binary')).toBe('image/jpeg');
    expect(toImageMime('image/webp')).toBe('image/webp');
    expect(toImageMime('text/html; charset=utf-8')).toBeNull();
    expect(toImageMime(null)).toBeNull();
  });

  it('guesses from the extension or data: header', () => {
    expect(mimeFromUrl('https://a.test/photo.JPEG?w=200#x')).toBe('image/jpeg');
    expect(mimeFromUrl('https://a.test/vector.svg')).toBe('image/svg+xml');
    expect(mimeFromUrl('data:image/png;base64,AAAA')).toBe('image/png');
    expect(mimeFromUrl('data:image/x-icon;base64,AAAA')).toBeNull();
    expect(mimeFromUrl('https://a.test/photo?id=3')).toBeNull();
    expect(mimeFromUrl('https://a.test/file.constructor')).toBeNull();
  });

  it('labels types, with a fallback for unknown ones', () => {
    expect(typeLabel('image/jpeg')).toBe('JPG');
    expect(typeLabel('image/webp')).toBe('WebP');
    expect(typeLabel('')).toBe('Image');
  });
});

describe('format', () => {
  it('writes dimensions with a multiplication sign', () => {
    expect(formatDimensions({ w: 5472, h: 3648 })).toBe('5472 × 3648');
  });

  it.each([
    [0, '0 KB'],
    [1, '1 KB'],
    [24_000, '24 KB'],
    [99_499, '99 KB'],
    [99_500, '0.1 MB'],
    [800_000, '0.8 MB'],
    [6_800_000, '6.8 MB'],
    [214_300_000, '214 MB'],
    [1_240_000_000, '1.2 GB'],
  ])('formats %i bytes as %s', (bytes, text) => {
    expect(formatBytes(bytes)).toBe(text);
  });

  it('shortens page addresses', () => {
    expect(formatPageUrl('https://www.unsplash.com/s/photos/mountains/?x=1#top')).toBe(
      'unsplash.com/s/photos/mountains',
    );
    expect(formatPageUrl('http://localhost:4173/')).toBe('localhost:4173');
    expect(formatPageUrl('chrome://extensions')).toBe('chrome://extensions');
    expect(formatPageUrl('')).toBe('');
  });
});

describe('svgSize', () => {
  it('prefers width and height, then the viewBox', () => {
    expect(svgSize('<svg width="120px" height="80"><rect/></svg>')).toEqual({ w: 120, h: 80 });
    expect(svgSize('<?xml version="1.0"?><svg viewBox="0 0 24.4 18"></svg>')).toEqual({
      w: 24,
      h: 18,
    });
    expect(svgSize("<svg width='100%' height='100%' viewBox='0,0,640,480'>")).toEqual({
      w: 640,
      h: 480,
    });
  });

  it('reads only the root tag', () => {
    expect(svgSize('<svg stroke-width="2" data-note="a > b"><rect width="9" height="9"/>')).toBe(
      null,
    );
    expect(svgSize('<html></html>')).toBeNull();
  });
});

describe('forEachLimit', () => {
  it('runs every item without exceeding the limit', async () => {
    let running = 0;
    let peak = 0;
    const done: number[] = [];
    await forEachLimit([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
      peak = Math.max(peak, ++running);
      await new Promise((resolve) => setTimeout(resolve, 8 - n));
      running--;
      done.push(n);
    });
    expect(peak).toBe(3);
    expect(done.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('finishes with nothing to do', async () => {
    await expect(forEachLimit([], 6, async () => {})).resolves.toBeUndefined();
  });
});

describe('withTimeout', () => {
  it('returns the result when the task is quick', async () => {
    await expect(withTimeout(Promise.resolve('done'), 1000, 'late')).resolves.toBe('done');
  });

  it('returns the fallback when the task takes too long', async () => {
    await expect(withTimeout(new Promise<string>(() => {}), 5, 'late')).resolves.toBe('late');
  });
});

describe('ids and messages', () => {
  it('hashes the same URL to the same id', () => {
    expect(hashString('https://a.test/1.jpg')).toBe(hashString('https://a.test/1.jpg'));
    expect(hashString('https://a.test/1.jpg')).not.toBe(hashString('https://a.test/2.jpg'));
  });

  it('accepts only well-formed messages', () => {
    const probe = (value: unknown) =>
      isMessage<WorkerMessage, 'PROBE'>(value, 'PROBE', { url: 'string' });
    expect(probe({ type: 'PROBE', url: 'https://a.test/1.jpg' })).toBe(true);
    for (const bad of [null, 'PROBE', { type: 'PROBE' }, { type: 'PROBE', url: 3 }]) {
      expect(probe(bad)).toBe(false);
    }
    expect(probe({ type: 'DOWNLOAD', url: 'https://a.test/1.jpg' })).toBe(false);
  });

  it('reads only web, data: and blob: URLs', () => {
    expect(['https://a.test', 'data:x', 'blob:y'].every(isReadableUrl)).toBe(true);
    expect(['file:///etc/passwd', 'chrome://version', 'javascript:1'].some(isReadableUrl)).toBe(
      false,
    );
  });
});
