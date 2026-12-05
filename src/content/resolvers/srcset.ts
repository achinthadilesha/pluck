export interface SrcsetEntry {
  url: string;
  w?: number;
  x?: number;
}

const isSpace = (char: string) => /\s/.test(char);

/**
 * Parses a srcset the way browsers do: a URL runs to the next whitespace, so commas inside
 * it (common on image CDNs) do not split it.
 */
export function parseSrcset(value: string): SrcsetEntry[] {
  const entries: SrcsetEntry[] = [];
  let i = 0;
  while (i < value.length) {
    while (i < value.length && (isSpace(value[i] ?? '') || value[i] === ',')) i++;
    const start = i;
    while (i < value.length && !isSpace(value[i] ?? '')) i++;
    let url = value.slice(start, i);
    if (!url) break;

    let descriptors = '';
    if (url.endsWith(',')) {
      url = url.replace(/,+$/, '');
    } else {
      const from = i;
      let depth = 0;
      while (i < value.length && !(value[i] === ',' && depth === 0)) {
        if (value[i] === '(') depth++;
        if (value[i] === ')') depth--;
        i++;
      }
      descriptors = value.slice(from, i);
    }

    const entry: SrcsetEntry = { url };
    for (const descriptor of descriptors.trim().split(/\s+/)) {
      const match = /^(\d*\.?\d+)([wx])$/i.exec(descriptor);
      if (match?.[2]?.toLowerCase() === 'w') entry.w = Number(match[1]);
      else if (match) entry.x = Number(match[1]);
    }
    entries.push(entry);
  }
  return entries;
}

/** The widest candidate, or the densest when none gives a width. No descriptor means 1x. */
export function largestInSrcset(value: string): string | null {
  const entries = parseSrcset(value);
  const byWidth = entries.some((entry) => entry.w !== undefined);
  const score = (entry: SrcsetEntry) => (byWidth ? (entry.w ?? 0) : (entry.x ?? 1));
  let best: SrcsetEntry | undefined;
  for (const entry of entries) if (!best || score(entry) > score(best)) best = entry;
  return best?.url ?? null;
}
