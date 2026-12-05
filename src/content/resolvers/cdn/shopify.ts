import type { CdnRewriter } from '../types.ts';
import { onDomain, parseWebUrl, withoutParams } from '../url.ts';

/** `_800x`, `_800x600`, `_x600`, `_crop_center` and `@2x`, right before the extension. */
const SIZE_SUFFIXES = /(_(\d+x\d*|x\d+)|_crop_[a-z]+|@\dx)+(?=\.[a-z0-9]+$)/i;

export const shopify: CdnRewriter = {
  name: 'shopify',
  test(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return false;
    return onDomain(parsed, 'cdn.shopify.com') || parsed.pathname.includes('/cdn/shop/');
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return [];
    const unresized = withoutParams(parsed, ['width', 'height', 'crop']);
    const original = new URL(unresized.href);
    original.pathname = original.pathname.replace(SIZE_SUFFIXES, '');
    return [...new Set([original.href, unresized.href])].filter((guess) => guess !== url);
  },
};
