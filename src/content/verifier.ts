import type { ProbeResult } from '../shared/probe.ts';
import { probeFromPage } from './probe.ts';
import { createVerifier } from './verify.ts';
import type { Verify } from './verify.ts';

type PluckWindow = Window & { pluckProbeCache?: Map<string, ProbeResult> };

/** The scanner and the hover button share what has been read, for as long as the page stays. */
export function pageVerifier(): Verify {
  const cache = ((window as PluckWindow).pluckProbeCache ??= new Map());
  return createVerifier(probeFromPage, { cache });
}
