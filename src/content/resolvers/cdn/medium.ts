import type { CdnRewriter } from '../types.ts';
import { parseWebUrl } from '../url.ts';

/** Both the old `/max/{n}/` form and today's `/v2/resize:fit:{n}/`. */
const WIDTH = /\/(max\/|resize:fit:)\d+(?=\/)/;

export const medium: CdnRewriter = {
  name: 'medium',
  test(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return false;
    const isHost =
      parsed.hostname === 'miro.medium.com' ||
      /^cdn-images-\d+\.medium\.com$/.test(parsed.hostname);
    return isHost && WIDTH.test(parsed.pathname);
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return [];
    parsed.pathname = parsed.pathname.replace(WIDTH, '/$14096');
    return parsed.href === url ? [] : [parsed.href];
  },
};
