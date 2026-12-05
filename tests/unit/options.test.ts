import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleCommand } from '../../src/background/commands.ts';
import { folderFromField, folderToField, formatShortcut } from '../../src/options/values.ts';
import type { FoundImage } from '../../src/shared/types.ts';
import { isIncluded, minSizeChoices } from '../../src/sidepanel/state/filters.ts';

afterEach(() => vi.unstubAllGlobals());

describe('options page values', () => {
  it('shows the folder below Downloads and reads it back', () => {
    expect(folderToField('Pluck/{site}')).toBe('Downloads/Pluck/{site}');
    expect(folderFromField('Downloads/Pluck/{site}')).toBe('Pluck/{site}');
  });

  it.each([
    ['downloads\\Art\\{site}\\', 'Art/{site}'],
    ['/Pictures', 'Pictures'],
    ['Downloads-old/x', 'Downloads-old/x'],
    ['Downloads/', 'Pluck/{site}'],
    ['  ', 'Pluck/{site}'],
  ])('reads %j', (field, pattern) => {
    expect(folderFromField(field)).toBe(pattern);
  });

  it('spaces out shortcut keys', () => {
    expect(formatShortcut('Alt+Shift+P')).toBe('Alt + Shift + P');
    expect(formatShortcut('⌥⇧P')).toBe('⌥⇧P');
    expect(formatShortcut('')).toBe('Not set');
    expect(formatShortcut(undefined)).toBe('Not set');
  });
});

describe('finding settings', () => {
  const image = (mime: string, long: number, source = 'img') =>
    ({ mime, source, natural: { w: long, h: 10 } }) as FoundImage;
  const all = { includeCssBackgrounds: true, includeIconsSvg: true };

  it('leaves out CSS backgrounds when switched off', () => {
    const background = image('image/jpeg', 900, 'css-bg');
    expect(isIncluded(background, all)).toBe(true);
    expect(isIncluded(background, { ...all, includeCssBackgrounds: false })).toBe(false);
  });

  it('treats only small SVGs as icons', () => {
    const off = { ...all, includeIconsSvg: false };
    expect(isIncluded(image('image/svg+xml', 127), off)).toBe(false);
    expect(isIncluded(image('image/svg+xml', 128), off)).toBe(true);
    expect(isIncluded(image('image/png', 64), off)).toBe(true);
    expect(isIncluded(image('image/svg+xml', 16), all)).toBe(true);
  });

  it('offers the stored minimum even when it is not a standard one', () => {
    expect(minSizeChoices(300)).toEqual([0, 300, 500, 1000]);
    expect(minSizeChoices(100)).toEqual([0, 100, 300, 500, 1000]);
  });
});

describe('the download shortcut', () => {
  function fakeChrome() {
    const calls: string[] = [];
    vi.stubGlobal('chrome', {
      sidePanel: { open: async () => void calls.push('open') },
      storage: {
        session: {
          set: async (value: object) => void calls.push(Object.keys(value).join()),
        },
      },
    });
    return calls;
  }

  it('opens the panel before anything else, then leaves the request', async () => {
    const calls = fakeChrome();
    await handleCommand('download-all', { windowId: 4 } as chrome.tabs.Tab);
    expect(calls).toEqual(['open', 'downloadAll']);
  });

  it('ignores other commands and missing tabs', async () => {
    const calls = fakeChrome();
    await handleCommand('other', { windowId: 4 } as chrome.tabs.Tab);
    await handleCommand('download-all');
    expect(calls).toEqual([]);
  });
});
