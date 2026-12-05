import type { CdnRewriter } from '../types.ts';
import { parseWebUrl } from '../url.ts';

/** `preview.redd.it/…` thumbnails have their original on `i.redd.it`. */
export const reddit: CdnRewriter = {
  name: 'reddit',
  test(url) {
    return parseWebUrl(url)?.hostname === 'preview.redd.it';
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    const name = parsed?.pathname.split('/').pop();
    if (!name) return [];
    // Newer names carry the post title: `a-red-fox-v0-abc123.jpg` → `abc123.jpg`.
    const file = name.split('-v0-').pop() ?? name;
    return [`https://i.redd.it/${file}`];
  },
};
