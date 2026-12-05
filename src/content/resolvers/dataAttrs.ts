import { largestInSrcset } from './srcset.ts';

/** Lazy-load and zoom attributes, in the order of HANDOFF §5. */
export const DATA_ATTRIBUTES = [
  'data-src',
  'data-srcset',
  'data-original',
  'data-full',
  'data-full-src',
  'data-hires',
  'data-zoom-image',
  'data-large_image',
  'data-lazy-src',
  'data-orig-file',
] as const;

/** Filters out flags and JSON ("true", "{...}") that share these attribute names. */
function looksLikeUrl(value: string): boolean {
  return /[./]/.test(value) && !/^[{[<]/.test(value) && !/^\d+(\.\d+)?$/.test(value);
}

/** Raw (possibly relative) image URLs found in an element's data attributes. */
export function dataAttributeValues(get: (name: string) => string | null): string[] {
  const values: string[] = [];
  for (const name of DATA_ATTRIBUTES) {
    const raw = get(name)?.trim();
    if (!raw) continue;
    const value = name === 'data-srcset' ? largestInSrcset(raw) : raw;
    if (value && looksLikeUrl(value)) values.push(value);
  }
  return values;
}
