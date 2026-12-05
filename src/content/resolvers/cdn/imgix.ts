import type { CdnRewriter } from '../types.ts';
import { onDomain, parseWebUrl, withoutParams } from '../url.ts';

const RESIZING = ['w', 'h', 'fit', 'crop', 'dpr'];

/** Imgix, including Unsplash which runs on it. */
export const imgix: CdnRewriter = {
  name: 'imgix',
  test(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return false;
    return (
      onDomain(parsed, 'imgix.net') ||
      parsed.hostname === 'images.unsplash.com' ||
      parsed.hostname === 'plus.unsplash.com'
    );
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return [];
    // A URL without size or quality parameters already serves the original file.
    if (![...RESIZING, 'q'].some((name) => parsed.searchParams.has(name))) return [];
    const original = withoutParams(parsed, [...RESIZING, 'q']);
    original.search = `${original.search ? `${original.search.slice(1)}&` : ''}q=100`;
    return original.href === url ? [] : [original.href];
  },
};
