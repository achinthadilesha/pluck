import type { CdnRewriter } from '../types.ts';
import { onDomain, parseWebUrl, withoutParams } from '../url.ts';

const SIZE_SUFFIX = /-\d+x\d+(?=\.(jpe?g|png|webp|avif|gif)$)/i;

/** WordPress thumbnails (`photo-300x200.jpg`) and the wp.com image proxy. */
export const wordpress: CdnRewriter = {
  name: 'wordpress',
  test(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return false;
    return (
      parsed.pathname.includes('/wp-content/uploads/') ||
      onDomain(parsed, 'wp.com') ||
      onDomain(parsed, 'files.wordpress.com')
    );
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return [];
    const unresized = withoutParams(parsed, ['w', 'resize', 'fit']);
    const original = new URL(unresized.href);
    original.pathname = original.pathname.replace(SIZE_SUFFIX, '');
    // The second guess covers files whose real name ends in a size.
    return [...new Set([original.href, unresized.href])].filter((guess) => guess !== url);
  },
};
