import type { CdnRewriter } from '../types.ts';
import { onDomain, parseWebUrl } from '../url.ts';

/** Parameter names Cloudinary understands in a transformation segment. */
const KNOWN =
  /^(a|ac|af|ar|b|bo|br|c|co|cs|d|dl|dn|dpr|du|e|eo|f|fl|fn|fps|g|h|if|ki|l|o|p|pg|q|r|so|sp|t|u|vc|vs|w|x|y|z)_[^/]+$/;
/** At least one of these marks a segment as a resize or re-encode (HANDOFF §5). */
const RESIZING = /^(w|h|c|q|f)_/;

function isTransformation(segment: string): boolean {
  const parts = segment.split(',');
  return parts.every((part) => KNOWN.test(part)) && parts.some((part) => RESIZING.test(part));
}

export const cloudinary: CdnRewriter = {
  name: 'cloudinary',
  test(url) {
    const parsed = parseWebUrl(url);
    return !!parsed && onDomain(parsed, 'cloudinary.com') && parsed.pathname.includes('/upload/');
  },
  upgrade(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return [];
    const [head, ...tail] = parsed.pathname.split('/upload/');
    const segments = tail.join('/upload/').split('/');
    const file = segments.pop() ?? '';
    // Transformations sit before the version (`v123`) and any folders.
    const version = segments.findIndex((segment) => /^v\d+$/.test(segment));
    const end = version === -1 ? segments.length : version;
    const kept = segments.filter((segment, i) => i >= end || !isTransformation(segment));
    parsed.pathname = `${head}/upload/${[...kept, file].join('/')}`;
    return parsed.href === url ? [] : [parsed.href];
  },
};
