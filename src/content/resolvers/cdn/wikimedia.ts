import type { CdnRewriter } from '../types.ts';
import { parseWebUrl } from '../url.ts';

/** `/{project}/{lang}/thumb/a/ab/File.jpg/320px-File.jpg` → `/{project}/{lang}/a/ab/File.jpg` */
const THUMB = /^(\/[^/]+\/[^/]+)\/thumb(\/[0-9a-f]\/[0-9a-f]{2}\/[^/]+)\/[^/]*\d+px-[^/]*$/;

/** Thumbnails come from either host; originals are on `upload`. */
const HOSTS = ['upload.wikimedia.org', 'thumb.wikimedia.org'];

export const wikimedia: CdnRewriter = {
  name: 'wikimedia',
  test(url) {
    const parsed = parseWebUrl(url);
    return !!parsed && HOSTS.includes(parsed.hostname) && THUMB.test(parsed.pathname);
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    if (!parsed || !THUMB.test(parsed.pathname)) return [];
    parsed.hostname = 'upload.wikimedia.org';
    parsed.pathname = parsed.pathname.replace(THUMB, '$1$2');
    parsed.search = '';
    return [parsed.href];
  },
};
