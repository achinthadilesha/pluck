import { createLimiter, withTimeout } from '../shared/pool.ts';
import { PROBE_TIMEOUT_MS } from '../shared/probe.ts';
import type { ProbeResult } from '../shared/probe.ts';

export const VERIFY_CONCURRENCY = 6;

export interface Verification {
  /** null when the URL is not a readable image. */
  result: ProbeResult | null;
  timedOut: boolean;
}

export type Verify = (url: string) => Promise<Verification>;

interface VerifierOptions {
  /** Successful reads by URL. Failures are not kept, so a rescan tries them again. */
  cache: Map<string, ProbeResult>;
  timeoutMs?: number;
}

/** Reads candidate files: six at a time, each within its time limit, each URL only once. */
export function createVerifier(
  read: (url: string) => Promise<ProbeResult | null>,
  { cache, timeoutMs = PROBE_TIMEOUT_MS }: VerifierOptions,
): Verify {
  const limit = createLimiter(VERIFY_CONCURRENCY);
  const pending = new Map<string, Promise<Verification>>();

  const check = async (url: string): Promise<Verification> => {
    const attempt = read(url).then(
      (result) => ({ result, timedOut: false }),
      () => ({ result: null, timedOut: false }),
    );
    const outcome = await withTimeout(attempt, timeoutMs, { result: null, timedOut: true });
    if (outcome.result) cache.set(url, outcome.result);
    return outcome;
  };

  return (url) => {
    const cached = cache.get(url);
    if (cached) return Promise.resolve({ result: cached, timedOut: false });
    let running = pending.get(url);
    if (!running) {
      // The clock starts when the read starts, not while it waits for a free slot.
      running = limit(() => check(url)).finally(() => pending.delete(url));
      pending.set(url, running);
    }
    return running;
  };
}
