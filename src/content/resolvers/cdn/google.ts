import type { CdnRewriter } from '../types.ts';
import { onDomain, parseWebUrl } from '../url.ts';

/** `=s220`, `=w400-h300-no`, `=h120` at the end of the path. */
const SIZE = /=[swh]\d+(-[A-Za-z0-9-]+)?$/;

/** Google user content: `=s0` asks for the original. */
export const google: CdnRewriter = {
  name: 'google',
  test(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return false;
    return (
      (onDomain(parsed, 'googleusercontent.com') || onDomain(parsed, 'ggpht.com')) &&
      SIZE.test(parsed.pathname)
    );
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return [];
    parsed.pathname = parsed.pathname.replace(SIZE, '=s0');
    return parsed.href === url ? [] : [parsed.href];
  },
};
