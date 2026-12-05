import { afterEach, describe, expect, it, vi } from 'vitest';
import { estimateJpegBytes } from '../../src/shared/encode/estimate.ts';
import { exportOptions, packagingFor } from '../../src/shared/exportOptions.ts';
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  loadSettings,
  normalizeSettings,
  saveSettings,
} from '../../src/shared/settings.ts';
import type { FoundImage } from '../../src/shared/types.ts';
import { exportLabel } from '../../src/sidepanel/state/filters.ts';

afterEach(() => vi.unstubAllGlobals());

describe('normalizeSettings', () => {
  it('returns the defaults for nothing or nonsense', () => {
    for (const raw of [undefined, null, 'x', 42, {}]) {
      expect(normalizeSettings(raw)).toEqual(DEFAULT_SETTINGS);
    }
  });

  it('keeps valid values and replaces invalid ones one by one', () => {
    const result = normalizeSettings({
      jpegQuality: 500,
      minSize: 100,
      zipThreshold: 7,
      defaultFormat: 'TIFF',
      stripMetadata: false,
      hoverButton: 'yes',
      pdf: { pageSize: 'a4', margin: 'huge' },
      filenamePattern: '   ',
      jpegBackground: '#123456',
    });
    expect(result).toMatchObject({
      jpegQuality: 100,
      minSize: 100,
      zipThreshold: 20,
      defaultFormat: 'JPEG',
      stripMetadata: false,
      hoverButton: true,
      pdf: { combine: 'one', pageSize: 'a4', margin: 'none' },
      filenamePattern: DEFAULT_SETTINGS.filenamePattern,
      jpegBackground: DEFAULT_SETTINGS.jpegBackground,
    });
  });
});

describe('storage', () => {
  function fakeStorage() {
    let data: Record<string, unknown> = {};
    vi.stubGlobal('chrome', {
      storage: {
        sync: {
          get: async () => structuredClone(data),
          set: async (next: Record<string, unknown>) => {
            await new Promise((resolve) => setTimeout(resolve, 2));
            data = { ...data, ...next };
          },
        },
      },
    });
    return () => data[SETTINGS_KEY];
  }

  it('merges changes made in quick succession', async () => {
    const stored = fakeStorage();
    await Promise.all([saveSettings({ minSize: 500 }), saveSettings({ jpegQuality: 70 })]);
    expect(stored()).toMatchObject({ minSize: 500, jpegQuality: 70 });
    await expect(loadSettings()).resolves.toMatchObject({ minSize: 500, jpegQuality: 70 });
  });

  it('falls back to the defaults when storage cannot be read', async () => {
    vi.stubGlobal('chrome', {});
    await expect(loadSettings()).resolves.toEqual(DEFAULT_SETTINGS);
  });
});

describe('packagingFor', () => {
  const options = (format: 'JPEG' | 'PDF' = 'JPEG', over = {}) =>
    exportOptions(DEFAULT_SETTINGS, format, over);

  it('bundles into a .zip only above the threshold', () => {
    expect(packagingFor(options(), 20)).toBe('files');
    expect(packagingFor(options(), 21)).toBe('zip');
    expect(packagingFor(options('JPEG', { zipThreshold: 0 }), 500)).toBe('files');
  });

  it('follows an explicit choice over the threshold', () => {
    expect(packagingFor(options('JPEG', { delivery: 'files' }), 50)).toBe('files');
    expect(packagingFor(options('JPEG', { delivery: 'zip' }), 2)).toBe('zip');
  });

  it('starts from the stored preference', () => {
    const zip = exportOptions({ ...DEFAULT_SETTINGS, delivery: 'zip' }, 'PNG');
    expect(packagingFor(zip, 1)).toBe('zip');
  });

  it('makes one file of a combined PDF, and handles separate PDFs like files', () => {
    expect(packagingFor(options('PDF'), 50)).toBe('pdf');
    // Unless a .zip is asked for outright.
    expect(packagingFor(options('PDF', { delivery: 'zip' }), 2)).toBe('pdf-zip');
    const each = options('PDF', { pdf: { combine: 'each', pageSize: 'fit', margin: 'none' } });
    expect(packagingFor(each, 3)).toBe('files');
    expect(packagingFor(each, 30)).toBe('zip');
  });
});

describe('export screen', () => {
  it.each([
    [3, 'PDF', 'one', 'Save 3 images as 1 PDF'],
    [1, 'PDF', 'one', 'Save 1 image as 1 PDF'],
    [3, 'PDF', 'each', 'Save 3 PDFs'],
    [1, 'PDF', 'each', 'Save 1 PDF'],
    [3, 'PNG', 'one', 'Download 3 as PNG'],
    [0, 'PDF', 'one', 'Select images to download'],
  ] as const)('labels %i %s (%s)', (count, format, combine, label) => {
    expect(exportLabel(count, format, combine)).toBe(label);
  });

  const image = (mime: string, bytes: number) =>
    ({ mime, bytes, natural: { w: 1000, h: 1000 } }) as FoundImage;

  it('estimates conversions from pixels and counts kept JPEGs exactly', () => {
    expect(estimateJpegBytes([image('image/jpeg', 1234)], 92, true)).toBe(1234);
    const low = estimateJpegBytes([image('image/png', 9)], 60, true);
    const high = estimateJpegBytes([image('image/png', 9)], 100, true);
    expect(low).toBe(100_000);
    expect(high).toBeCloseTo(850_000);
    expect(estimateJpegBytes([image('image/jpeg', 1)], 92, false)).toBeCloseTo(330_000);
  });
});
