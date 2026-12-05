import type { CdnRewriter } from '../types.ts';
import { parseWebUrl } from '../url.ts';

/** `/236x/`, `/474x/`, `/736x/`, `/75x75_RS/` … */
const SIZE_FOLDER = /^\/\d+x\d*(_[A-Za-z]+)?\//;

export const pinterest: CdnRewriter = {
  name: 'pinterest',
  test(url) {
    const parsed = parseWebUrl(url);
    return parsed?.hostname === 'i.pinimg.com' && SIZE_FOLDER.test(parsed.pathname);
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    if (!parsed || !SIZE_FOLDER.test(parsed.pathname)) return [];
    parsed.pathname = parsed.pathname.replace(SIZE_FOLDER, '/originals/');
    // Thumbnails are always JPEG; the upload may have been a PNG.
    const png = parsed.href.replace(/\.jpg$/i, '.png');
    return [...new Set([parsed.href, png])];
  },
};
