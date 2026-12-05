import type { FoundImage } from '../shared/types.ts';

interface Entry {
  image: FoundImage;
  /** Distinct page positions, so re-reading an element never counts as a duplicate. */
  occurrences: Set<number>;
}

const area = ({ w, h }: FoundImage['displayed']) => w * h;

/** Combines two sightings of one file: earliest position, largest rendering, any upgrade. */
function combine(a: FoundImage, b: FoundImage): FoundImage {
  const upgraded = a.upgradedVia === null && b.upgradedVia !== null ? b : a;
  const merged: FoundImage = {
    ...a,
    pageUrl: upgraded.pageUrl,
    source: upgraded.source,
    upgradedVia: upgraded.upgradedVia,
    domIndex: Math.min(a.domIndex, b.domIndex),
    displayed: area(b.displayed) > area(a.displayed) ? b.displayed : a.displayed,
  };
  const alt = a.alt ?? b.alt;
  if (alt) merged.alt = alt;
  // One successful upgrade of this file answers for all its copies.
  if (merged.upgradedVia !== null) delete merged.upgradeFailed;
  else if (b.upgradeFailed) merged.upgradeFailed = true;
  return merged;
}

/** Everything found so far, one entry per resolved file. */
export function createResultSet(isOnPage: (occurrence: number) => boolean = () => true) {
  const entries = new Map<string, Entry>();

  return {
    /** Returns the image to send to the panel, or null if nothing it shows has changed. */
    add(image: FoundImage, occurrences: readonly number[]): FoundImage | null {
      const entry = entries.get(image.id);
      if (!entry) {
        entries.set(image.id, { image, occurrences: new Set(occurrences) });
        return image;
      }
      // A page that re-renders replaces its elements: those are not extra copies.
      for (const occurrence of entry.occurrences) {
        if (!isOnPage(occurrence)) entry.occurrences.delete(occurrence);
      }
      for (const occurrence of occurrences) entry.occurrences.add(occurrence);
      const merged = combine(entry.image, image);
      const changed = JSON.stringify(merged) !== JSON.stringify(entry.image);
      entry.image = merged;
      return changed ? merged : null;
    },
    /** The page positions that show an image. */
    occurrencesOf(id: string): number[] {
      return [...(entries.get(id)?.occurrences ?? [])];
    },
    get found(): number {
      return entries.size;
    },
    get duplicates(): number {
      let total = 0;
      for (const entry of entries.values()) total += entry.occurrences.size - 1;
      return total;
    },
  };
}
