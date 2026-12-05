import type { FoundImage, Size } from '../shared/types.ts';
import type { Candidate } from './collect/types.ts';
import { isSupportedMime } from '../shared/mime.ts';
import { upgradeCandidates } from './resolvers/index.ts';
import { pickLargest } from './resolvers/pick.ts';
import { toFoundImage } from './toFoundImage.ts';
import type { Verify } from './verify.ts';

export interface ResolveTools {
  verify: Verify;
  loadSize: (url: string) => Promise<Size | null>;
  blobToDataUrl: (url: string) => Promise<string | null>;
  /** False when the user only wants what the page shows. */
  upgrade?: boolean;
}

/** Reads the page's version and every possible upgrade, and keeps the largest. */
export async function resolveCandidate(
  candidate: Candidate,
  { verify, loadSize, blobToDataUrl, upgrade = true }: ResolveTools,
): Promise<FoundImage | null> {
  const upgrades = upgrade ? upgradeCandidates(candidate.url, candidate.links) : [];
  const [page, verified] = await Promise.all([
    verify(candidate.url),
    Promise.all(
      upgrades.map(async (found) => ({ ...found, result: (await verify(found.url)).result })),
    ),
  ]);

  // A file that timed out would only time out again if the page loaded it.
  const pageSize =
    page.result?.natural ??
    candidate.hint ??
    (page.timedOut ? null : await loadSize(candidate.url));

  const winner = pickLargest(pageSize, verified);
  if (winner) {
    const { url, via, result, natural } = winner;
    return toFoundImage(candidate, { url, via, probe: result, natural });
  }

  let url = candidate.url;
  if (url.startsWith('blob:')) {
    // The side panel cannot open the page's blob: URLs.
    const dataUrl = await blobToDataUrl(url);
    if (!dataUrl) return null;
    url = dataUrl;
  }
  // Nothing larger: keep what the page shows. If candidates existed and none could be read,
  // say so; readable but smaller ones mean the page already shows the largest.
  const upgradeFailed =
    verified.length > 0 &&
    !verified.some(({ result }) => result?.natural && isSupportedMime(result.mime));
  return toFoundImage(candidate, {
    url,
    via: null,
    probe: page.result,
    natural: pageSize,
    upgradeFailed,
  });
}
