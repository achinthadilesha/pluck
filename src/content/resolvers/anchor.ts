import { isCdnUrl } from './cdn/index.ts';
import { parseWebUrl, toAbsolute } from './url.ts';

const IMAGE_FILE = /\.(jpe?g|png|webp|avif|gif)$/i;

/** A link counts when it names an image file or belongs to a known image CDN. */
export function isFullSizeLink(href: string): boolean {
  const url = parseWebUrl(href);
  if (!url) return false;
  return IMAGE_FILE.test(url.pathname) || isCdnUrl(href);
}

/**
 * The full-size file linked around an element. A link that wraps several images (a whole card)
 * is ignored: it cannot be the larger version of all of them.
 */
export function wrappingImageLink(element: Element): string | null {
  const anchor = element.closest('a[href]');
  if (!anchor) return null;
  const images = anchor.querySelectorAll('img').length;
  if (images > (element instanceof HTMLImageElement ? 1 : 0)) return null;
  const href = toAbsolute(anchor.getAttribute('href') ?? '', anchor.baseURI);
  return href && isFullSizeLink(href) ? href : null;
}
