import { hashString } from '../shared/hash.ts';
import { isSupportedMime, mimeFromUrl } from '../shared/mime.ts';
import type { ProbeResult } from '../shared/probe.ts';
import type { FoundImage, Size, UpgradeVia } from '../shared/types.ts';
import type { Candidate } from './collect/types.ts';

/** `data:` images smaller than this are placeholders (HANDOFF §5). */
const MIN_DATA_BYTES = 2048;
/** Anything this thin is a tracking pixel or spacer. */
const PIXEL_EDGE = 2;

/** The version of an image that will be shown and downloaded. */
export interface Resolution {
  url: string;
  via: UpgradeVia;
  probe: ProbeResult | null;
  natural: Size | null;
  upgradeFailed?: boolean;
}

/**
 * Applies the "what counts as an image" rules to the chosen version. The minimum-size setting
 * is not applied here: the side panel filters on it, so it can change without rescanning.
 */
export function toFoundImage(
  candidate: Candidate,
  { url, via, probe, natural, upgradeFailed }: Resolution,
): FoundImage | null {
  if (!natural || natural.w <= PIXEL_EDGE || natural.h <= PIXEL_EDGE) return null;
  // Icons and other formats the export cannot handle.
  if (probe && !isSupportedMime(probe.mime)) return null;

  // Inline <svg> also travels as a data: URL, but it is a real element, not a placeholder.
  const isDataImage = candidate.source !== 'svg' && url.startsWith('data:');
  if (isDataImage && probe && probe.bytes < MIN_DATA_BYTES) return null;

  const image: FoundImage = {
    id: hashString(url),
    pageUrl: candidate.url,
    resolvedUrl: url,
    displayed: candidate.displayed,
    natural,
    upgradedVia: via,
    mime: probe?.mime ?? mimeFromUrl(url) ?? '',
    source: candidate.source,
    domIndex: candidate.domIndex,
  };
  if (probe) image.bytes = probe.bytes;
  if (upgradeFailed) image.upgradeFailed = true;
  if (candidate.alt) image.alt = candidate.alt;
  return image;
}
