import { backgroundUrls } from './cssUrls.ts';
import { renderedSize } from './dom.ts';
import { backgroundLinks, noLinks } from './links.ts';
import type { CandidateData } from './types.ts';

const PSEUDO_ELEMENTS = ['::before', '::after'];

/** CSS background images on an element and its ::before / ::after. */
export function collectBackgrounds(element: Element): CandidateData[] {
  const urls = backgroundUrls(getComputedStyle(element).backgroundImage, devicePixelRatio);

  for (const pseudo of PSEUDO_ELEMENTS) {
    const style = getComputedStyle(element, pseudo);
    // Without content the pseudo-element is never rendered.
    if (style.content === 'none' || style.content === 'normal') continue;
    urls.push(...backgroundUrls(style.backgroundImage, devicePixelRatio));
  }

  if (urls.length === 0) return [];
  const displayed = renderedSize(element);
  // Links and data attributes can only be matched to an element with exactly one picture.
  const single = urls.length === 1 && !(element instanceof HTMLImageElement);
  return urls.map((url) => ({
    url,
    source: 'css-bg',
    displayed,
    links: single ? backgroundLinks(element) : noLinks(),
  }));
}
