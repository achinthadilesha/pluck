import { isSupportedMime } from '../../shared/mime.ts';
import type { ProbeResult } from '../../shared/probe.ts';
import type { Size } from '../../shared/types.ts';
import type { UpgradeCandidate } from './types.ts';

export interface VerifiedUpgrade extends UpgradeCandidate {
  result: ProbeResult | null;
}

export interface Winner extends UpgradeCandidate {
  result: ProbeResult;
  natural: Size;
}

export const pixelArea = (size: Size | null | undefined) => (size ? size.w * size.h : 0);

/**
 * The largest readable upgrade, but only if it has more pixels than what the page shows.
 * Between equals, the earlier step of the chain wins.
 */
export function pickLargest(
  pageSize: Size | null,
  upgrades: readonly VerifiedUpgrade[],
): Winner | null {
  let winner: Winner | null = null;
  for (const { url, via, result } of upgrades) {
    if (!result?.natural || !isSupportedMime(result.mime)) continue;
    if (pixelArea(result.natural) <= pixelArea(winner?.natural ?? pageSize)) continue;
    winner = { url, via, result, natural: result.natural };
  }
  return winner;
}
