import { describe, expect, it } from 'vitest';
import { isFullSizeLink } from '../../src/content/resolvers/anchor.ts';
import { dataAttributeValues } from '../../src/content/resolvers/dataAttrs.ts';
import { upgradeCandidates } from '../../src/content/resolvers/index.ts';
import { pickLargest } from '../../src/content/resolvers/pick.ts';
import { largestInSrcset, parseSrcset } from '../../src/content/resolvers/srcset.ts';
import { toAbsolute, withoutParams } from '../../src/content/resolvers/url.ts';

describe('srcset', () => {
  it('takes the widest candidate', () => {
    expect(largestInSrcset('a.jpg 400w, c.jpg 1600w, b.jpg 800w')).toBe('c.jpg');
  });

  it('takes the densest candidate, treating no descriptor as 1x', () => {
    expect(largestInSrcset('a.jpg, b.jpg 2x, c.jpg 1.5x')).toBe('b.jpg');
    expect(largestInSrcset('a.jpg 0.5x, b.jpg')).toBe('b.jpg');
  });

  it('keeps commas that are part of a URL', () => {
    const value =
      'https://res.cloudinary.com/d/image/upload/w_300,c_fill/a.jpg 300w,\n https://res.cloudinary.com/d/image/upload/w_900,c_fill/a.jpg 900w';
    expect(parseSrcset(value).map((entry) => entry.w)).toEqual([300, 900]);
    expect(largestInSrcset(value)).toContain('w_900,c_fill');
  });

  it('copes with trailing commas, extra descriptors and empty values', () => {
    expect(parseSrcset('a.jpg,b.jpg 2x,')).toEqual([{ url: 'a.jpg,b.jpg', x: 2 }]);
    expect(parseSrcset('a.jpg, b.jpg 100w 50h')).toEqual([
      { url: 'a.jpg' },
      { url: 'b.jpg', w: 100 },
    ]);
    expect(largestInSrcset('')).toBeNull();
    expect(largestInSrcset(' , ')).toBeNull();
  });
});

describe('data attributes', () => {
  const read = (attributes: Record<string, string>) =>
    dataAttributeValues((name) => attributes[name] ?? null);

  it('reads the listed attributes in order, taking the largest of data-srcset', () => {
    expect(
      read({
        'data-orig-file': '/g.jpg',
        'data-srcset': '/b.jpg 100w, /c.jpg 900w',
        'data-src': '/a.jpg',
        'data-zoom-image': 'https://a.test/f.jpg',
        'data-unrelated': '/x.jpg',
      }),
    ).toEqual(['/a.jpg', '/c.jpg', 'https://a.test/f.jpg', '/g.jpg']);
  });

  it('skips flags, numbers and JSON', () => {
    expect(read({ 'data-full': 'true', 'data-src': '{"a":"b.jpg"}', 'data-hires': '1.5' })).toEqual(
      [],
    );
  });
});

describe('wrapping links', () => {
  it.each([
    ['https://a.test/photo.jpg', true],
    ['https://a.test/photo.WEBP?download=1', true],
    ['https://pbs.twimg.com/media/abc?format=jpg&name=small', true],
    ['https://a.test/gallery/42', false],
    ['https://a.test/icon.svg', false],
    ['https://commons.wikimedia.org/wiki/File:Globe', false],
    ['javascript:void(0)', false],
  ])('%s → %s', (href, expected) => {
    expect(isFullSizeLink(href)).toBe(expected);
  });
});

describe('urls', () => {
  it('resolves relative values and rejects what an image cannot load', () => {
    expect(toAbsolute(' ../b.jpg ', 'https://a.test/x/y/page')).toBe('https://a.test/x/b.jpg');
    expect(toAbsolute('javascript:alert(1)', 'https://a.test/')).toBeNull();
    expect(toAbsolute('http://[bad', 'https://a.test/')).toBeNull();
  });

  it('removes parameters without re-encoding the others', () => {
    const url = new URL('https://a.test/i.jpg?w=10&sig=a%2Fb+c&h=2');
    expect(withoutParams(url, ['w', 'h']).href).toBe('https://a.test/i.jpg?sig=a%2Fb+c');
    expect(url.search).toContain('w=10');
  });
});

describe('upgradeCandidates', () => {
  const page = 'https://blog.test/wp-content/uploads/a-300x200.jpg';

  it('follows the chain order and rewrites everything it found', () => {
    const result = upgradeCandidates(page, {
      srcset: ['https://blog.test/wp-content/uploads/a-1024x683.jpg'],
      anchor: 'https://blog.test/full/a.jpg',
      data: ['https://blog.test/zoom/a.jpg'],
    });
    expect(result.map((candidate) => candidate.via)).toEqual([
      'srcset',
      'anchor-href',
      'data-attr',
      'cdn:wordpress',
    ]);
    expect(result.at(-1)?.url).toBe('https://blog.test/wp-content/uploads/a.jpg');
  });

  it('lists each URL once and never the page’s own', () => {
    const same = 'https://a.test/big.jpg';
    expect(
      upgradeCandidates('https://a.test/small.jpg', {
        srcset: ['https://a.test/small.jpg', same],
        anchor: same,
        data: [same],
      }),
    ).toEqual([{ url: same, via: 'srcset' }]);
  });
});

describe('pickLargest', () => {
  const upgrade = (url: string, w: number, mime = 'image/jpeg') => ({
    url,
    via: 'data-attr' as const,
    result: { mime, bytes: 1, natural: { w, h: w } },
  });

  it('keeps the largest readable upgrade', () => {
    const winner = pickLargest({ w: 100, h: 100 }, [
      upgrade('a', 300),
      { url: 'broken', via: 'srcset', result: null },
      upgrade('b', 900),
      upgrade('c', 500),
    ]);
    expect(winner?.url).toBe('b');
  });

  it('keeps the page’s version unless an upgrade has more pixels', () => {
    expect(pickLargest({ w: 300, h: 300 }, [upgrade('a', 300), upgrade('b', 200)])).toBeNull();
  });

  it('prefers the earlier step between equals', () => {
    expect(pickLargest(null, [upgrade('first', 400), upgrade('second', 400)])?.url).toBe('first');
  });

  it('ignores formats that cannot be exported', () => {
    expect(pickLargest(null, [upgrade('a', 900, 'image/tiff')])).toBeNull();
  });
});
