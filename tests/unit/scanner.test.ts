import { describe, expect, it, vi } from 'vitest';
import { backgroundUrls } from '../../src/content/collect/cssUrls.ts';
import type { Candidate } from '../../src/content/collect/types.ts';
import { dedupeCandidates } from '../../src/content/dedupe.ts';
import { resolveCandidate } from '../../src/content/resolve.ts';
import { createResultSet } from '../../src/content/results.ts';
import { toFoundImage } from '../../src/content/toFoundImage.ts';
import type { ProbeResult } from '../../src/shared/probe.ts';

const noLinks = { srcset: [], anchor: null, data: [] };
const candidate = (over: Partial<Candidate> = {}): Candidate => ({
  url: 'https://a.test/photo.jpg',
  source: 'img',
  domIndex: 0,
  displayed: { w: 100, h: 80 },
  links: noLinks,
  ...over,
});
const jpeg = (w: number, h: number): ProbeResult => ({
  mime: 'image/jpeg',
  bytes: 5000,
  natural: { w, h },
});

describe('backgroundUrls', () => {
  it('reads every url() layer and skips gradients', () => {
    expect(
      backgroundUrls(
        'linear-gradient(rgba(0, 0, 0, 0.2), rgb(1, 2, 3)), url("https://a.test/1.jpg"), url(https://a.test/2.png)',
      ),
    ).toEqual(['https://a.test/1.jpg', 'https://a.test/2.png']);
  });

  it('keeps commas, parentheses and escaped quotes inside a URL', () => {
    expect(backgroundUrls('url("https://a.test/a_(1),b.jpg")')).toEqual([
      'https://a.test/a_(1),b.jpg',
    ]);
    expect(backgroundUrls('url("https://a.test/say\\"hi\\".jpg")')).toEqual([
      'https://a.test/say"hi".jpg',
    ]);
  });

  it('takes the image-set() option the page renders', () => {
    const set = 'image-set(url("a.png") 1dppx, url("b.png") 2dppx, url("c.png") 3dppx)';
    expect(backgroundUrls(set, 1)).toEqual(['a.png']);
    expect(backgroundUrls(set, 2)).toEqual(['b.png']);
    expect(backgroundUrls(set, 4)).toEqual(['c.png']);
  });

  it('finds nothing in empty values', () => {
    expect(backgroundUrls('none')).toEqual([]);
    expect(backgroundUrls('')).toEqual([]);
    expect(backgroundUrls('radial-gradient(red, blue)')).toEqual([]);
  });
});

describe('dedupeCandidates', () => {
  it('merges copies of a URL, keeping the first position and the best details', () => {
    const result = dedupeCandidates([
      candidate({ domIndex: 0 }),
      candidate({ domIndex: 100, url: 'https://a.test/other.jpg' }),
      candidate({ domIndex: 200, displayed: { w: 400, h: 300 }, alt: 'Ridge' }),
    ]);

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      occurrences: [0, 200],
      candidate: candidate({ domIndex: 0, displayed: { w: 400, h: 300 }, alt: 'Ridge' }),
    });
  });

  it('keeps lazy images apart when they share a placeholder', () => {
    const lazy = (domIndex: number, file: string) =>
      candidate({ domIndex, links: { ...noLinks, data: [file] } });

    expect(dedupeCandidates([lazy(0, 'one'), lazy(100, 'two'), lazy(200, 'one')])).toMatchObject([
      { occurrences: [0, 200] },
      { occurrences: [100] },
    ]);
  });

  it('lets a copy without links join one that has them', () => {
    const linked = candidate({ domIndex: 100, links: { ...noLinks, anchor: 'big' } });
    const [only, ...rest] = dedupeCandidates([candidate({ domIndex: 0 }), linked]);

    expect(rest).toEqual([]);
    expect(only?.candidate.links.anchor).toBe('big');
    expect(only?.candidate.domIndex).toBe(0);
  });

  it('does not modify its input', () => {
    const input = [candidate(), candidate({ domIndex: 100, displayed: { w: 900, h: 900 } })];
    dedupeCandidates(input);
    expect(input[0]?.displayed).toEqual({ w: 100, h: 80 });
  });
});

describe('toFoundImage', () => {
  const natural = { w: 1200, h: 800 };
  const probe = { mime: 'image/jpeg', bytes: 5000, natural };
  const asShown = (over: Partial<Candidate> = {}, result: ProbeResult | null = probe) => {
    const c = candidate(over);
    return toFoundImage(c, { url: c.url, via: null, probe: result, natural });
  };

  it('builds an image that is not upgraded', () => {
    expect(asShown({ alt: 'Ridge' })).toMatchObject({
      pageUrl: 'https://a.test/photo.jpg',
      resolvedUrl: 'https://a.test/photo.jpg',
      mime: 'image/jpeg',
      bytes: 5000,
      alt: 'Ridge',
      upgradedVia: null,
    });
  });

  it('keeps an image that could not be fetched, without a file size', () => {
    const image = asShown({}, null);
    expect(image?.mime).toBe('image/jpeg');
    expect(image).not.toHaveProperty('bytes');
  });

  it('drops broken images, tracking pixels and unsupported formats', () => {
    const build = (size: { w: number; h: number } | null, mime = 'image/jpeg') =>
      toFoundImage(candidate(), { url: 'u', via: null, probe: { ...probe, mime }, natural: size });
    expect(build(null)).toBeNull();
    expect(build({ w: 1, h: 1 })).toBeNull();
    expect(build({ w: 600, h: 2 })).toBeNull();
    expect(build(natural, 'image/x-icon')).toBeNull();
  });

  it('drops small data: placeholders but keeps small inline SVG and larger data: images', () => {
    const url = 'data:image/png;base64,AAAA';
    const small = { mime: 'image/png', bytes: 2047, natural };
    expect(asShown({ url }, small)).toBeNull();
    expect(asShown({ url }, { ...small, bytes: 2048 })).not.toBeNull();
    expect(asShown({ url, source: 'svg' }, { ...small, mime: 'image/svg+xml' })).not.toBeNull();
  });
});

describe('resolveCandidate', () => {
  const tools = (files: Record<string, ProbeResult>, timedOut: string[] = []) => ({
    verify: vi.fn(async (url: string) => ({
      result: files[url] ?? null,
      timedOut: timedOut.includes(url),
    })),
    loadSize: vi.fn(async () => ({ w: 50, h: 50 })),
    blobToDataUrl: vi.fn(async () => 'data:image/png;base64,AAAA'),
  });
  const thumb = 'https://a.test/thumb.jpg';
  const full = 'https://a.test/full.jpg';
  const withData = candidate({ url: thumb, links: { ...noLinks, data: [full] } });

  it('switches to a larger version and records how it was found', async () => {
    const image = await resolveCandidate(
      withData,
      tools({ [thumb]: jpeg(100, 80), [full]: jpeg(2000, 1600) }),
    );
    expect(image).toMatchObject({
      pageUrl: thumb,
      resolvedUrl: full,
      natural: { w: 2000, h: 1600 },
      upgradedVia: 'data-attr',
    });
  });

  it('keeps the page’s version when every candidate fails, and says so', async () => {
    const image = await resolveCandidate(withData, tools({ [thumb]: jpeg(100, 80) }));
    expect(image).toMatchObject({ resolvedUrl: thumb, upgradedVia: null, upgradeFailed: true });
  });

  it('reports no failure when a candidate is readable but smaller', async () => {
    const image = await resolveCandidate(
      withData,
      tools({ [thumb]: jpeg(100, 80), [full]: jpeg(50, 40) }),
    );
    expect(image).toMatchObject({ resolvedUrl: thumb, upgradedVia: null });
    expect(image).not.toHaveProperty('upgradeFailed');
  });

  it('reports no failure for an image with nothing to try', async () => {
    const image = await resolveCandidate(candidate(), tools({}));
    expect(image).not.toHaveProperty('upgradeFailed');
  });

  it('upgrades a placeholder that is too small to list', async () => {
    const url = 'data:image/gif;base64,R0';
    const placeholder = candidate({ url, links: { ...noLinks, data: [full] } });
    const image = await resolveCandidate(
      placeholder,
      tools({
        [url]: { mime: 'image/gif', bytes: 40, natural: { w: 1, h: 1 } },
        [full]: jpeg(9, 9),
      }),
    );
    expect(image?.resolvedUrl).toBe(full);
  });

  it('asks the page for the size of a file it could not fetch', async () => {
    const toolbox = tools({});
    const image = await resolveCandidate(candidate(), toolbox);
    expect(image?.natural).toEqual({ w: 50, h: 50 });
  });

  it('does not wait a second time for a file that timed out', async () => {
    const toolbox = tools({}, ['https://a.test/photo.jpg']);
    expect(await resolveCandidate(candidate(), toolbox)).toBeNull();
    expect(toolbox.loadSize).not.toHaveBeenCalled();
  });

  it('copies a blob: image into a URL the panel can open', async () => {
    const url = 'blob:https://a.test/1';
    const image = await resolveCandidate(
      candidate({ url }),
      tools({ [url]: { mime: 'image/png', bytes: 9000, natural: { w: 9, h: 9 } } }),
    );
    expect(image?.resolvedUrl).toBe('data:image/png;base64,AAAA');
  });
});

describe('createResultSet', () => {
  const image = (over: Parameters<typeof candidate>[0] = {}, via: 'srcset' | null = null) => {
    const c = candidate(over);
    const result = toFoundImage(c, {
      url: 'https://a.test/full.jpg',
      via,
      probe: jpeg(900, 900),
      natural: { w: 900, h: 900 },
    });
    if (!result) throw new Error('fixture image was rejected');
    return result;
  };

  it('counts other elements showing the same file as duplicates', () => {
    const results = createResultSet();
    expect(results.add(image({ domIndex: 0 }), [0])).not.toBeNull();
    results.add(image({ domIndex: 100 }), [100, 200]);

    expect(results.found).toBe(1);
    expect(results.duplicates).toBe(2);
  });

  it('does not count an element again when it is re-read', () => {
    const results = createResultSet();
    results.add(image(), [0]);

    expect(results.add(image(), [0])).toBeNull();
    expect(results.duplicates).toBe(0);
  });

  it('does not count elements that replaced removed ones', () => {
    const removed = new Set<number>();
    const results = createResultSet((occurrence) => !removed.has(occurrence));
    results.add(image({ domIndex: 0 }), [0]);
    for (let render = 1; render <= 20; render++) {
      removed.add((render - 1) * 100);
      results.add(image({ domIndex: render * 100 }), [render * 100]);
    }

    expect(results.duplicates).toBe(0);
  });

  it('drops the failure flag once a copy of the file was upgraded', () => {
    const results = createResultSet();
    results.add({ ...image({ domIndex: 0 }), upgradeFailed: true }, [0]);
    const update = results.add(image({ domIndex: 100 }, 'srcset'), [100]);

    expect(update).not.toHaveProperty('upgradeFailed');
  });

  it('sends an update when a later sighting adds the upgrade or an earlier position', () => {
    const results = createResultSet();
    results.add(image({ domIndex: 500, url: 'https://a.test/full.jpg' }), [500]);
    const update = results.add(
      image({ domIndex: 100, url: 'https://a.test/thumb.jpg' }, 'srcset'),
      [100],
    );

    expect(update).toMatchObject({
      domIndex: 100,
      upgradedVia: 'srcset',
      pageUrl: 'https://a.test/thumb.jpg',
    });
  });
});
