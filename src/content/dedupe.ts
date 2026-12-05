import type { Candidate } from './collect/types.ts';
import type { Links } from './resolvers/types.ts';

export interface UniqueCandidate {
  candidate: Candidate;
  /** The page positions (domIndex) that show this image. */
  occurrences: number[];
}

const area = (c: Candidate) => c.displayed.w * c.displayed.h;
const hasLinks = ({ srcset, anchor, data }: Links) =>
  srcset.length > 0 || anchor !== null || data.length > 0;

function merge(entry: UniqueCandidate, candidate: Candidate): void {
  const kept = entry.candidate;
  entry.occurrences.push(candidate.domIndex);
  if (candidate.domIndex < kept.domIndex) kept.domIndex = candidate.domIndex;
  if (area(candidate) > area(kept)) kept.displayed = candidate.displayed;
  const alt = kept.alt ?? candidate.alt;
  if (alt) kept.alt = alt;
  const hint = kept.hint ?? candidate.hint;
  if (hint) kept.hint = hint;
}

/**
 * Merges copies of an image before it is read. Elements with the same URL but different links
 * stay apart: lazy images often share one placeholder. Copies without links join the first.
 */
export function dedupeCandidates(candidates: readonly Candidate[]): UniqueCandidate[] {
  const byUrl = new Map<string, Map<string, UniqueCandidate>>();
  // Linked copies first, so that plain ones have something to join.
  const ordered = [...candidates].sort(
    (a, b) => Number(hasLinks(b.links)) - Number(hasLinks(a.links)),
  );

  for (const candidate of ordered) {
    const variants = byUrl.get(candidate.url) ?? new Map<string, UniqueCandidate>();
    byUrl.set(candidate.url, variants);
    const signature = JSON.stringify(candidate.links);
    const entry = hasLinks(candidate.links)
      ? variants.get(signature)
      : variants.values().next().value;
    if (entry) merge(entry, candidate);
    else {
      variants.set(signature, {
        candidate: { ...candidate },
        occurrences: [candidate.domIndex],
      });
    }
  }

  return [...byUrl.values()]
    .flatMap((variants) => [...variants.values()])
    .sort((a, b) => a.candidate.domIndex - b.candidate.domIndex);
}
