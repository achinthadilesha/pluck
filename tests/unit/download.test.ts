import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Naming } from '../../src/shared/download/naming.ts';
import { saveFile } from '../../src/shared/download/save.ts';
import { createSourceFetcher } from '../../src/shared/download/source.ts';
import type { PageReader } from '../../src/shared/download/source.ts';
import type { SourceImage } from '../../src/shared/encode/types.ts';
import { exportOptions } from '../../src/shared/exportOptions.ts';
import type { Packaging } from '../../src/shared/exportOptions.ts';
import { formatByteProgress } from '../../src/shared/format.ts';
import { DEFAULT_SETTINGS } from '../../src/shared/settings.ts';
import type { FoundImage } from '../../src/shared/types.ts';
import {
  PARALLEL_DOWNLOADS,
  createItem,
  runDownloads,
} from '../../src/sidepanel/download/runner.ts';
import type { DownloadTools } from '../../src/sidepanel/download/runner.ts';
import {
  doneTitle,
  notices,
  overallProgress,
  statusLine,
} from '../../src/sidepanel/download/summary.ts';
import type { DownloadItem } from '../../src/sidepanel/download/types.ts';

afterEach(() => vi.unstubAllGlobals());

const naming: Naming = {
  pattern: '{site}-{index}-{width}x{height}',
  folder: 'Pluck/a.test',
  site: 'a.test',
  total: 6,
  date: new Date(2026, 0, 1),
};
const options = exportOptions(DEFAULT_SETTINGS, 'JPEG');
const image = (over: Partial<FoundImage> = {}): FoundImage => ({
  id: 'id',
  pageUrl: 'https://a.test/p.jpg',
  resolvedUrl: 'https://a.test/p.jpg',
  displayed: { w: 10, h: 10 },
  natural: { w: 1200, h: 800 },
  upgradedVia: null,
  mime: 'image/jpeg',
  bytes: 1000,
  source: 'img',
  domIndex: 0,
  ...over,
});
const item = (over: Partial<DownloadItem> = {}): DownloadItem => ({
  ...createItem(naming, image(), 1, 'jpg'),
  ...over,
});

const jpegSource: SourceImage = { bytes: new Uint8Array(500), mime: 'image/jpeg' };
const tools = (over: Partial<DownloadTools> = {}): DownloadTools => ({
  fetchSource: async () => jpegSource,
  encode: async () => ({
    blob: new Blob(['1234']),
    extension: 'jpg',
    width: 600,
    height: 400,
    notes: [],
  }),
  save: async () => 7,
  zip: async () => new Blob(['zipped!']),
  pdf: async () => new Uint8Array(9),
  ...over,
});

/** Runs a batch and returns the items as the updates left them. */
async function run(
  count: number,
  over: Partial<DownloadTools> = {},
  abort?: AbortController,
  packaging: Packaging = 'files',
) {
  const items = Array.from({ length: count }, (_, i) => createItem(naming, image(), i + 1, 'jpg'));
  const signal = (abort ?? new AbortController()).signal;
  const onBundling = vi.fn();
  const result = await runDownloads(items, {
    naming,
    options,
    packaging,
    signal,
    onBundling,
    tools: tools(over),
    update: (index, change) => Object.assign(items[index - 1] as DownloadItem, change),
  });
  return Object.assign(items, { result, onBundling });
}

describe('runDownloads', () => {
  it('saves into the folder under the name of what was actually encoded', async () => {
    const save = vi.fn(async () => 7);
    const [only] = await run(1, { save });

    expect(save).toHaveBeenCalledWith(
      expect.any(Blob),
      'Pluck/a.test/a.test-01-600x400.jpg',
      expect.anything(),
    );
    expect(only).toMatchObject({
      phase: 'saved',
      progress: 1,
      savedBytes: 4,
      sourceBytes: 500,
      downloadId: 7,
      fileName: 'a.test-01-600x400.jpg',
    });
  });

  it(`works on ${PARALLEL_DOWNLOADS} files at a time`, async () => {
    let active = 0;
    let peak = 0;
    await run(11, {
      save: async () => {
        peak = Math.max(peak, ++active);
        await new Promise((resolve) => setTimeout(resolve, 3));
        active--;
        return 1;
      },
    });
    expect(peak).toBe(4);
  });

  it('carries on after a failure', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let call = 0;
    const items = await run(3, {
      fetchSource: async () => {
        if (++call === 2) throw new Error('403');
        return jpegSource;
      },
    });
    expect(items.map((i) => i.phase)).toEqual(['saved', 'failed', 'saved']);
  });

  it('stops on cancel, keeping what was saved and starting nothing new', async () => {
    const abort = new AbortController();
    const fetchSource = vi.fn(async () => jpegSource);
    let saves = 0;
    const items = await run(
      9,
      {
        fetchSource,
        save: async () => {
          if (++saves === 1) return 1;
          abort.abort();
          abort.signal.throwIfAborted();
          return 2;
        },
      },
      abort,
    );

    expect(items.filter((i) => i.phase === 'saved')).toHaveLength(1);
    expect(items.filter((i) => i.phase === 'cancelled')).toHaveLength(8);
    expect(fetchSource.mock.calls.length).toBeLessThan(9);
  });
});

describe('runDownloads into one file', () => {
  it.each(['zip', 'pdf'] as const)('saves one %s once every image is processed', async (kind) => {
    const save = vi.fn(async () => 9);
    const items = await run(3, { save }, undefined, kind);

    expect(save).toHaveBeenCalledTimes(1);
    expect(items.onBundling).toHaveBeenCalledTimes(1);
    expect(items.map((i) => i.phase)).toEqual(['saved', 'saved', 'saved']);
    expect(items.every((i) => i.downloadId === 9)).toBe(true);
    expect(items.result.bundleBytes).toBe(kind === 'zip' ? 7 : 9);
  });

  it('names the archive by site and date, and the PDF by the pattern', async () => {
    const save = vi.fn<(blob: Blob, path: string) => Promise<number>>(async () => 1);
    await run(2, { save }, undefined, 'zip');
    await run(2, { save }, undefined, 'pdf');

    expect(save.mock.calls.map((call) => call[1])).toEqual([
      'Pluck/a.test/a.test-2026-01-01.zip',
      'Pluck/a.test/a.test-01-600x400.pdf',
    ]);
  });

  it('puts the files in the archive in order, leaving out failures', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const zip = vi.fn<(entries: { name: string }[]) => Promise<Blob>>(async () => new Blob(['z']));
    let call = 0;
    const items = await run(
      4,
      {
        zip,
        fetchSource: async () => {
          const mine = ++call;
          if (mine === 2) throw new Error('403');
          await new Promise((resolve) => setTimeout(resolve, 10 - mine * 2));
          return jpegSource;
        },
      },
      undefined,
      'zip',
    );

    expect(zip.mock.calls[0]?.[0].map((entry) => entry.name)).toEqual([
      'a.test-01-600x400.jpg',
      'a.test-03-600x400.jpg',
      'a.test-04-600x400.jpg',
    ]);
    expect(items.map((i) => i.phase)).toEqual(['saved', 'failed', 'saved', 'saved']);
  });

  it('marks everything failed when the combined file cannot be written', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const items = await run(2, { zip: () => Promise.reject(new Error('full')) }, undefined, 'zip');
    expect(items.map((i) => i.phase)).toEqual(['failed', 'failed']);
  });

  it('writes nothing when cancelled while assembling', async () => {
    const abort = new AbortController();
    const save = vi.fn(async () => 1);
    const items = await run(
      2,
      {
        save,
        zip: async () => {
          abort.abort();
          return new Blob();
        },
      },
      abort,
      'zip',
    );
    expect(save).not.toHaveBeenCalled();
    expect(items.map((i) => i.phase)).toEqual(['cancelled', 'cancelled']);
  });
});

describe('saveFile', () => {
  /** A stand-in for chrome.downloads that finishes when told to. */
  function fakeDownloads(initial = 'in_progress') {
    const listeners = new Set<(delta: unknown) => void>();
    const downloads = {
      download: vi.fn(async () => 3),
      search: vi.fn(async () => [{ state: initial }]),
      cancel: vi.fn(async () => {}),
      onChanged: {
        addListener: (listener: (delta: unknown) => void) => listeners.add(listener),
        removeListener: (listener: (delta: unknown) => void) => listeners.delete(listener),
      },
    };
    vi.stubGlobal('chrome', { downloads });
    const emit = (state: string) => {
      for (const listener of listeners) listener({ id: 3, state: { current: state } });
    };
    return { downloads, listeners, emit };
  }
  const path = 'Pluck/a.test/x.jpg';
  const started = () => new Promise((resolve) => setTimeout(resolve, 5));

  it('numbers taken names and releases the blob URL once Chrome is done', async () => {
    const { downloads, listeners, emit } = fakeDownloads();
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const result = saveFile(new Blob(['x']), path, new AbortController().signal);
    await started();
    expect(revoke).not.toHaveBeenCalled();
    emit('complete');

    await expect(result).resolves.toBe(3);
    expect(downloads.download).toHaveBeenCalledWith(
      expect.objectContaining({ filename: path, conflictAction: 'uniquify', saveAs: false }),
    );
    expect(revoke).toHaveBeenCalledTimes(1);
    expect(listeners.size).toBe(0);
    revoke.mockRestore();
  });

  it('notices a download that finished before it was listening', async () => {
    fakeDownloads('complete');
    await expect(saveFile(new Blob(), path, new AbortController().signal)).resolves.toBe(3);
  });

  it('cancels the Chrome download when aborted', async () => {
    const { downloads } = fakeDownloads();
    const abort = new AbortController();
    const result = saveFile(new Blob(), path, abort.signal);
    await started();
    abort.abort();

    await expect(result).rejects.toThrow('Cancelled');
    expect(downloads.cancel).toHaveBeenCalledWith(3);
  });

  it('fails when Chrome interrupts', async () => {
    const { emit } = fakeDownloads();
    const result = saveFile(new Blob(), path, new AbortController().signal);
    await started();
    emit('interrupted');
    await expect(result).rejects.toThrow('interrupted');
  });
});

describe('createSourceFetcher', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);
  const dataUrl = `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
  const fetchImage = (reader: PageReader | null, signal = new AbortController().signal) =>
    createSourceFetcher(reader)(image(), () => {}, signal);

  /** The panel's own request gets `status`; data: URLs work as usual. */
  function stubNetwork(status: number, body: BodyInit) {
    const real = fetch;
    vi.stubGlobal('fetch', async (url: string) =>
      url.startsWith('data:') ? real(url) : new Response(body, { status }),
    );
  }

  it('reads the type from the bytes', async () => {
    stubNetwork(200, png);
    const reader = vi.fn(async () => null);
    await expect(fetchImage(reader)).resolves.toEqual({ bytes: png, mime: 'image/png' });
    expect(reader).not.toHaveBeenCalled();
  });

  it.each([
    [403, 'no'],
    [200, '<html>Hotlinking is not allowed</html>'],
  ])('asks the page after status %i without an image', async (status, body) => {
    stubNetwork(status, body);
    const reader = vi.fn(async () => dataUrl);
    await expect(fetchImage(reader)).resolves.toMatchObject({ mime: 'image/png' });
    expect(reader).toHaveBeenCalledWith('https://a.test/p.jpg');
  });

  it('goes straight to the page for its blob: URLs', async () => {
    stubNetwork(200, png);
    const reader = vi.fn(async () => dataUrl);
    await createSourceFetcher(reader)(
      image({ resolvedUrl: 'blob:https://a.test/1' }),
      () => {},
      new AbortController().signal,
    );
    expect(reader).toHaveBeenCalledWith('blob:https://a.test/1');
  });

  it('stops waiting for the page as soon as the download is cancelled', async () => {
    stubNetwork(403, 'no');
    const abort = new AbortController();
    const result = fetchImage(() => new Promise(() => {}), abort.signal);
    setTimeout(() => abort.abort(), 5);
    await expect(result).rejects.toThrow('Cancelled');
  });

  it('fails when the page cannot read it either', async () => {
    stubNetwork(403, 'no');
    await expect(fetchImage(async () => null)).rejects.toThrow('page could not read');
  });
});

describe('summaries', () => {
  const saved = (over: Partial<DownloadItem> = {}) =>
    item({ phase: 'saved', progress: 1, ...over });

  it('weights progress by file size', () => {
    const overall = overallProgress([
      saved({ sourceBytes: 3000 }),
      item({ sourceBytes: 1000, progress: 0 }),
    ]);
    expect(overall).toMatchObject({ saved: 1, totalBytes: 4000, loadedBytes: 3000 });
    expect(overall.fraction).toBe(0.75);
  });

  it('counts a file of unknown size as average, and failures as finished', () => {
    expect(
      overallProgress([
        item({ sourceBytes: 100, progress: 0 }),
        item({ sourceBytes: 0, phase: 'failed' }),
      ]).fraction,
    ).toBe(0.5);
  });

  it('writes both byte counts in one unit', () => {
    expect(formatByteProgress(21_600_000, 48_200_000)).toBe('21.6 / 48.2 MB');
    expect(formatByteProgress(0, 48_200_000)).toBe('0.0 / 48.2 MB');
    expect(formatByteProgress(12_000, 80_000)).toBe('12 / 80 KB');
  });

  it('says what is happening and how long is left', () => {
    const converting = [
      item({ phase: 'converting', image: image({ mime: 'image/webp' }), progress: 0.5 }),
    ];
    expect(statusLine(converting, 'JPEG', 8000)).toBe('Converting to JPEG · about 8 seconds left');
    expect(statusLine([item({ phase: 'fetching', progress: 0.5 })], 'JPEG', 200)).toBe(
      'Saving originals',
    );
    expect(statusLine([item({ phase: 'fetching', progress: 0.1 })], 'JPEG', 20_000)).toBe(
      'Saving originals · about 3 minutes left',
    );
  });

  it('titles the Done screen by how many were saved', () => {
    expect(doneTitle([saved(), saved()])).toBe('2 images saved');
    expect(doneTitle([saved()])).toBe('1 image saved');
    expect(doneTitle([saved(), item({ phase: 'cancelled' })])).toBe('1 of 2 images saved');
    expect(doneTitle([item({ phase: 'failed' })])).toBe('No images saved');
  });

  it('warns about images with no larger version, naming a shared size', () => {
    const small = saved({ image: image({ upgradeFailed: true }) });
    expect(notices([small, small, saved()])).toEqual([
      {
        title: '2 images had no larger version.',
        detail: 'They were saved at the size shown on the page (1200 × 800).',
      },
    ]);
    const other = saved({ image: image({ upgradeFailed: true, natural: { w: 5, h: 5 } }) });
    expect(notices([small, other])[0]?.detail).toBe(
      'They were saved at the size shown on the page.',
    );
    // Not saved, so there is nothing to warn about.
    expect(notices([item({ image: image({ upgradeFailed: true }) })])).toEqual([]);
  });

  it('reports failures, scaling, stills and kept metadata', () => {
    const titles = notices([
      item({ phase: 'failed' }),
      saved({ notes: ['downscaled'] }),
      saved({ notes: ['first-frame', 'metadata-kept'] }),
    ]).map((notice) => notice.title);

    expect(titles).toEqual([
      '1 image couldn’t be saved.',
      '1 image was scaled down.',
      '1 animation was saved as a still.',
      'Metadata couldn’t be removed from 1 image.',
    ]);
  });

  it('says nothing when all went well', () => {
    expect(notices([saved()])).toEqual([]);
  });
});
