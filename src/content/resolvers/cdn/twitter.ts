import type { CdnRewriter } from '../types.ts';
import { parseWebUrl, withoutParams } from '../url.ts';

const LEGACY_SIZE = /:(thumb|small|medium|large|orig)$/;

/** X / Twitter media: `name=orig` is the uploaded size. */
export const twitter: CdnRewriter = {
  name: 'twitter',
  test(url) {
    const parsed = parseWebUrl(url);
    return (
      parsed?.hostname === 'pbs.twimg.com' &&
      /^\/(media|card_img|ext_tw_video_thumb)\//.test(parsed.pathname)
    );
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return [];
    let result = parsed;
    if (LEGACY_SIZE.test(parsed.pathname)) {
      result.pathname = parsed.pathname.replace(LEGACY_SIZE, ':orig');
    } else {
      result = withoutParams(parsed, ['name']);
      result.search = `${result.search ? `${result.search.slice(1)}&` : ''}name=orig`;
    }
    return result.href === url ? [] : [result.href];
  },
};
