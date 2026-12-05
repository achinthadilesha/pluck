import { cdnCandidates } from './cdn/index.ts';
import type { Links, UpgradeCandidate } from './types.ts';

/**
 * The resolver chain of HANDOFF §5, in order: srcset, wrapping link, data attributes, then CDN
 * rewrites of the page URL and of everything found before. The first mention of a URL wins.
 */
export function upgradeCandidates(pageUrl: string, links: Links): UpgradeCandidate[] {
  const fromPage: UpgradeCandidate[] = [
    ...links.srcset.map((url): UpgradeCandidate => ({ url, via: 'srcset' })),
    ...(links.anchor ? [{ url: links.anchor, via: 'anchor-href' } as const] : []),
    ...links.data.map((url): UpgradeCandidate => ({ url, via: 'data-attr' })),
  ];
  const rewritten = [pageUrl, ...fromPage.map((candidate) => candidate.url)].flatMap(cdnCandidates);

  const seen = new Set([pageUrl]);
  return [...fromPage, ...rewritten].filter((candidate) => {
    if (seen.has(candidate.url)) return false;
    seen.add(candidate.url);
    return true;
  });
}
