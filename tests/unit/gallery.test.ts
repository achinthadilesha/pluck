import { describe, expect, it } from 'vitest';
import type { FoundImage } from '../../src/shared/types.ts';
import { gridKeyTarget, radioKeyTarget } from '../../src/shared/ui/radio.ts';
import {
  allSelected,
  downloadLabel,
  filterByType,
  meetsMinSize,
  selectRange,
  sortImages,
  toggleOne,
  toggleVisible,
  totalBytes,
  typeChips,
} from '../../src/sidepanel/state/filters.ts';
import { isScannable, pageKey, unavailableReason } from '../../src/sidepanel/state/tab.ts';

function image(id: string, over: Partial<FoundImage> = {}): FoundImage {
  return {
    id,
    pageUrl: `https://a.test/${id}`,
    resolvedUrl: `https://a.test/${id}`,
    displayed: { w: 100, h: 100 },
    natural: { w: 1000, h: 800 },
    upgradedVia: null,
    mime: 'image/jpeg',
    source: 'img',
    domIndex: 0,
    ...over,
  };
}

const images = [
  image('a', { domIndex: 0, natural: { w: 640, h: 480 }, bytes: 300 }),
  image('b', { domIndex: 1, natural: { w: 4000, h: 3000 }, bytes: 100, mime: 'image/png' }),
  image('c', { domIndex: 2, natural: { w: 200, h: 900 }, mime: 'image/gif' }),
  image('d', { domIndex: 3, natural: { w: 640, h: 480 }, bytes: 900 }),
];
const ids = (list: FoundImage[]) => list.map((i) => i.id);

describe('filtering', () => {
  it('measures the long edge', () => {
    const tall = image('t', { natural: { w: 20, h: 300 } });
    expect(meetsMinSize(tall, 300)).toBe(true);
    expect(meetsMinSize(tall, 301)).toBe(false);
    expect(meetsMinSize(tall, 0)).toBe(true);
  });

  it('counts chips, listing GIF and AVIF only when found', () => {
    expect(typeChips(images).map((c) => `${c.label} ${c.count}`)).toEqual([
      'All 4',
      'JPG 2',
      'PNG 1',
      'WebP 0',
      'SVG 0',
      'GIF 1',
    ]);
  });

  it('filters by type', () => {
    expect(ids(filterByType(images, 'image/jpeg'))).toEqual(['a', 'd']);
    expect(filterByType(images, 'all')).toHaveLength(4);
  });
});

describe('sorting', () => {
  it('sorts by pixel count, breaking ties by page position', () => {
    expect(ids(sortImages(images, 'largest'))).toEqual(['b', 'a', 'd', 'c']);
  });

  it('sorts by page order whatever order images arrived in', () => {
    expect(ids(sortImages([...images].reverse(), 'page'))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('sorts by file size, with unknown sizes last', () => {
    expect(ids(sortImages(images, 'file-size'))).toEqual(['d', 'a', 'b', 'c']);
  });

  it('does not reorder the original list', () => {
    sortImages(images, 'largest');
    expect(ids(images)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('selection', () => {
  it('adds up known file sizes', () => {
    expect(totalBytes(images)).toBe(1300);
    expect(totalBytes([])).toBe(0);
  });

  it('toggles one image', () => {
    const once = toggleOne(new Set(), 'a');
    expect([...once]).toEqual(['a']);
    expect([...toggleOne(once, 'a')]).toEqual([]);
  });

  it('selects all visible, then clears only those', () => {
    const hidden = new Set(['z', 'a']);
    const all = toggleVisible(hidden, ['a', 'b']);
    expect([...all].sort()).toEqual(['a', 'b', 'z']);
    expect([...toggleVisible(all, ['a', 'b'])]).toEqual(['z']);
  });

  it('is not "all selected" when nothing is visible', () => {
    expect(allSelected(new Set(['a']), [])).toBe(false);
  });

  it.each([
    [0, 'JPEG', 'Select images to download'],
    [3, 'JPEG', 'Download 3 as JPEG'],
    [1, 'PNG', 'Download 1 as PNG'],
    [12, 'PDF', 'Save 12 as PDF'],
  ] as const)('labels the button for %i %s', (count, format, label) => {
    expect(downloadLabel(count, format)).toBe(label);
  });
});

describe('keyboard and tabs', () => {
  it('moves through a radio group and wraps', () => {
    expect(radioKeyTarget('ArrowRight', 2, 3)).toBe(0);
    expect(radioKeyTarget('ArrowLeft', 0, 3)).toBe(2);
    expect(radioKeyTarget('ArrowDown', 0, 3)).toBe(1);
    expect(radioKeyTarget('End', 0, 3)).toBe(2);
    expect(radioKeyTarget('Home', 2, 3)).toBe(0);
    expect(radioKeyTarget('Tab', 0, 3)).toBeNull();
  });

  it('treats an #anchor as the same page but a hash route as a new one', () => {
    expect(pageKey('https://a.test/doc#part-2')).toBe('https://a.test/doc');
    expect(pageKey('https://a.test/app#/photos')).toBe('https://a.test/app#/photos');
    expect(pageKey('https://a.test/app#!/photos')).toBe('https://a.test/app#!/photos');
  });

  it('knows which pages can be scanned', () => {
    expect(isScannable('https://a.test/')).toBe(true);
    expect(isScannable('file:///tmp/a.html')).toBe(true);
    for (const url of [
      undefined,
      'chrome://extensions',
      'about:blank',
      'chrome-extension://abc/page.html',
      'https://chromewebstore.google.com/detail/x',
      'https://chrome.google.com/webstore/detail/x',
    ]) {
      expect(isScannable(url)).toBe(false);
    }
  });
});

describe('range selection and grid keys', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'];

  it('selects from the anchor to the clicked card, in either direction', () => {
    expect([...selectRange(new Set(), ids, 'b', 'd')]).toEqual(['b', 'c', 'd']);
    expect([...selectRange(new Set(), ids, 'e', 'c')].sort()).toEqual(['c', 'd', 'e']);
  });

  it('adds to a selection and copes with a missing anchor', () => {
    expect([...selectRange(new Set(['a']), ids, 'c', 'd')].sort()).toEqual(['a', 'c', 'd']);
    expect([...selectRange(new Set(), ids, 'gone', 'd')]).toEqual(['d']);
    expect([...selectRange(new Set(['z']), ids, 'b', 'missing')]).toEqual(['z']);
  });

  it.each([
    ['ArrowRight', 0, 1],
    ['ArrowRight', 5, 5],
    ['ArrowLeft', 0, 0],
    ['ArrowLeft', 3, 2],
    ['ArrowDown', 0, 2],
    ['ArrowUp', 3, 1],
    ['ArrowUp', 1, 1],
    ['Home', 4, 0],
    ['End', 1, 5],
  ])('%s from %i goes to %i in two columns of six', (key, from, to) => {
    expect(gridKeyTarget(key, from, 6, 2)).toBe(to);
  });

  it('lands on the last card when Down passes a shorter last row', () => {
    expect(gridKeyTarget('ArrowDown', 3, 6, 2)).toBe(5);
    expect(gridKeyTarget('ArrowDown', 4, 5, 2)).toBe(4);
    expect(gridKeyTarget('ArrowDown', 2, 5, 3)).toBe(4);
    expect(gridKeyTarget('x', 1, 6, 2)).toBeNull();
  });

  it('explains why a page cannot be scanned', () => {
    expect(unavailableReason('chrome://extensions')).toBe('restricted');
    expect(unavailableReason(undefined)).toBe('restricted');
    expect(unavailableReason('https://chromewebstore.google.com/detail/x')).toBe('restricted');
    expect(unavailableReason('https://a.test/paper.pdf?page=2')).toBe('pdf');
    expect(unavailableReason('file:///Users/me/page.html')).toBe('file');
    expect(unavailableReason('https://a.test/')).toBe('refused');
  });
});
