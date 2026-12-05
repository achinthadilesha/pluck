import { afterEach, describe, expect, it, vi } from 'vitest';
import { syncContextMenu } from '../../src/background/contextMenus.ts';
import { withOffscreen } from '../../src/background/offscreen.ts';
import { badgePosition, isHoverable, pillPosition } from '../../src/content/overlay/position.ts';
import { DEFAULT_SETTINGS } from '../../src/shared/settings.ts';
import type { FoundImage } from '../../src/shared/types.ts';
import { upgradeSummary } from '../../src/shared/upgradeText.ts';

afterEach(() => vi.unstubAllGlobals());

describe('hover eligibility', () => {
  it.each([
    [640, 427, true],
    [200, 100, true],
    [100, 900, true],
    [199, 199, false],
    [800, 60, false],
  ])('%i × %i → %s', (w, h, expected) => {
    expect(isHoverable({ w, h })).toBe(expected);
  });
});

describe('overlay placement', () => {
  const viewport = { w: 1000, h: 700 };
  const pill = { w: 300, h: 40 };
  const rect = (left: number, top: number, w: number, h: number) => ({
    left,
    top,
    right: left + w,
    bottom: top + h,
  });

  it('puts the pill in the top right corner of the image', () => {
    expect(pillPosition(rect(100, 50, 600, 400), pill, viewport)).toEqual({ x: 388, y: 62 });
  });

  it('keeps the pill inside the window', () => {
    expect(pillPosition(rect(0, -300, 220, 900), pill, viewport)).toEqual({ x: 8, y: 8 });
    expect(pillPosition(rect(900, 690, 600, 400), pill, viewport)).toEqual({ x: 692, y: 652 });
  });

  it('puts the badge bottom left, or nowhere when it would meet the pill', () => {
    const badge = { w: 150, h: 24 };
    expect(badgePosition(rect(100, 50, 600, 400), badge, 102, viewport)).toEqual({
      x: 112,
      y: 414,
    });
    expect(badgePosition(rect(100, 50, 600, 90), badge, 102, viewport)).toBeNull();
  });
});

describe('upgradeSummary', () => {
  const image = (over: Partial<FoundImage>): FoundImage =>
    ({
      natural: { w: 5472, h: 3648 },
      displayed: { w: 640, h: 427 },
      upgradedVia: 'srcset',
      ...over,
    }) as FoundImage;

  it('matches the design’s sentence', () => {
    expect(upgradeSummary(image({}))).toBe('73× more pixels · original found via srcset');
  });

  it.each([
    ['anchor-href', 'original found via the linked file'],
    ['data-attr', 'original found via a data attribute'],
    ['cdn:imgix', 'original found via the Imgix rule'],
    ['cdn:wordpress', 'original found via the WordPress rule'],
  ] as const)('names %s', (upgradedVia, text) => {
    expect(upgradeSummary(image({ upgradedVia }))).toContain(text);
  });

  it('gives a decimal for small gains and none when there is no gain', () => {
    expect(
      upgradeSummary(image({ natural: { w: 200, h: 100 }, displayed: { w: 100, h: 80 } })),
    ).toMatch(/^2\.5× more pixels/);
    expect(upgradeSummary(image({ upgradedVia: null, displayed: { w: 5472, h: 3648 } }))).toBe(
      'Largest version found',
    );
    expect(
      upgradeSummary(image({ upgradedVia: null, upgradeFailed: true, displayed: { w: 0, h: 0 } })),
    ).toBe('No larger version could be loaded');
  });
});

describe('offscreen document', () => {
  function fakeOffscreen() {
    let open = false;
    const create = vi.fn(async () => {
      if (open) throw new Error('already open');
      await new Promise((resolve) => setTimeout(resolve, 2));
      open = true;
    });
    const close = vi.fn(async () => {
      open = false;
    });
    vi.stubGlobal('chrome', {
      runtime: {
        ContextType: { OFFSCREEN_DOCUMENT: 'OFFSCREEN_DOCUMENT' },
        getContexts: async () => (open ? [{}] : []),
      },
      offscreen: { Reason: { BLOBS: 'BLOBS' }, createDocument: create, closeDocument: close },
    });
    return { create, close, isOpen: () => open };
  }
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  it('is shared by overlapping tasks and closed after the last', async () => {
    const fake = fakeOffscreen();
    const seen: boolean[] = [];
    await Promise.all(
      [3, 9].map((ms) =>
        withOffscreen(async () => {
          await pause(ms);
          seen.push(fake.isOpen());
        }),
      ),
    );
    expect(seen).toEqual([true, true]);
    expect(fake.create).toHaveBeenCalledTimes(1);
    expect(fake.close).toHaveBeenCalledTimes(1);
  });

  it('closes after a failed task and opens again for the next', async () => {
    const fake = fakeOffscreen();
    await expect(withOffscreen(() => Promise.reject(new Error('x')))).rejects.toThrow('x');
    await withOffscreen(async () => {});
    expect(fake.create).toHaveBeenCalledTimes(2);
    expect(fake.isOpen()).toBe(false);
  });
});

describe('context menu', () => {
  function fakeMenus(enabled: boolean) {
    const items: chrome.contextMenus.CreateProperties[] = [];
    vi.stubGlobal('chrome', {
      runtime: {},
      storage: {
        sync: { get: async () => ({ settings: { ...DEFAULT_SETTINGS, contextMenu: enabled } }) },
      },
      contextMenus: {
        removeAll: async () => void items.splice(0),
        create: (item: chrome.contextMenus.CreateProperties, done: () => void) => {
          items.push(item);
          done();
        },
      },
    });
    return items;
  }

  it('offers the three formats and the panel, on images', async () => {
    const items = fakeMenus(true);
    await syncContextMenu();
    await syncContextMenu();

    expect(items.map((item) => item.title)).toEqual([
      'Pluck original as',
      'PNG',
      'JPEG',
      'PDF',
      undefined,
      'Open in Pluck panel',
    ]);
    expect(items.every((item) => item.contexts?.[0] === 'image')).toBe(true);
  });

  it('is removed when switched off', async () => {
    const items = fakeMenus(false);
    await syncContextMenu();
    expect(items).toEqual([]);
  });
});
