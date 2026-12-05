import { describe, expect, it, vi } from 'vitest';
import { VERIFY_CONCURRENCY, createVerifier } from '../../src/content/verify.ts';
import type { ProbeResult } from '../../src/shared/probe.ts';
import { createLimiter } from '../../src/shared/pool.ts';

const image: ProbeResult = { mime: 'image/jpeg', bytes: 10, natural: { w: 10, h: 10 } };
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('createVerifier', () => {
  it('reads each URL once, even while it is still loading', async () => {
    const read = vi.fn(async () => {
      await pause(5);
      return image;
    });
    const verify = createVerifier(read, { cache: new Map() });

    await Promise.all([verify('a'), verify('a')]);
    await verify('a');

    expect(read).toHaveBeenCalledTimes(1);
  });

  it('reuses a cache from an earlier scan', async () => {
    const read = vi.fn(async () => image);
    const cache = new Map([['a', image]]);

    expect((await createVerifier(read, { cache })('a')).result).toBe(image);
    expect(read).not.toHaveBeenCalled();
  });

  it('does not remember failures', async () => {
    const read = vi.fn(async () => null);
    const verify = createVerifier(read, { cache: new Map() });

    await verify('a');
    await verify('a');

    expect(read).toHaveBeenCalledTimes(2);
  });

  it(`runs at most ${VERIFY_CONCURRENCY} reads at once`, async () => {
    let running = 0;
    let peak = 0;
    const verify = createVerifier(
      async () => {
        peak = Math.max(peak, ++running);
        await pause(3);
        running--;
        return image;
      },
      { cache: new Map() },
    );

    await Promise.all(Array.from({ length: 25 }, (_, i) => verify(`url-${i}`)));

    expect(peak).toBe(VERIFY_CONCURRENCY);
  });

  it('gives up after the time limit and frees the slot', async () => {
    const verify = createVerifier(
      (url) => (url.startsWith('stuck') ? new Promise(() => {}) : Promise.resolve(image)),
      { cache: new Map(), timeoutMs: 10 },
    );
    const stuck = Array.from({ length: VERIFY_CONCURRENCY }, (_, i) => verify(`stuck-${i}`));

    await expect(verify('fine')).resolves.toEqual({ result: image, timedOut: false });
    await expect(stuck[0]).resolves.toEqual({ result: null, timedOut: true });
  });

  it('treats a thrown error as unreadable', async () => {
    const verify = createVerifier(() => Promise.reject(new Error('offline')), { cache: new Map() });
    await expect(verify('a')).resolves.toEqual({ result: null, timedOut: false });
  });
});

describe('createLimiter', () => {
  it('never exceeds the limit when tasks arrive as others finish', async () => {
    const limit = createLimiter(2);
    let running = 0;
    let peak = 0;
    const task = () =>
      limit(async () => {
        peak = Math.max(peak, ++running);
        await pause(2);
        running--;
      });

    const first = [task(), task(), task()];
    await first[0];
    await Promise.all([...first, task(), task()]);

    expect(peak).toBe(2);
  });

  it('frees the slot when a task fails', async () => {
    const limit = createLimiter(1);
    await expect(limit(() => Promise.reject(new Error('no')))).rejects.toThrow('no');
    await expect(limit(async () => 'next')).resolves.toBe('next');
  });
});
