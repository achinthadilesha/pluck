import type { CdnRewriter } from '../types.ts';
import { onDomain, parseWebUrl } from '../url.ts';

/** `71abc._AC_SX425_.jpg` → `71abc.jpg` */
const MODIFIERS = /\._[^/]*_(?=\.(jpe?g|png|gif|webp)$)/i;

export const amazon: CdnRewriter = {
  name: 'amazon',
  test(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return false;
    return (
      (onDomain(parsed, 'media-amazon.com') ||
        onDomain(parsed, 'ssl-images-amazon.com') ||
        onDomain(parsed, 'images-amazon.com')) &&
      parsed.pathname.startsWith('/images/')
    );
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return [];
    parsed.pathname = parsed.pathname.replace(MODIFIERS, '');
    return parsed.href === url ? [] : [parsed.href];
  },
};
