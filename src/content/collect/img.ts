import type { ImageSource } from '../../shared/types.ts';
import { renderedSize } from './dom.ts';
import { imageLinks } from './links.ts';
import type { CandidateData } from './types.ts';

function sourceOf(img: HTMLImageElement): ImageSource {
  if (img.parentElement instanceof HTMLPictureElement) return 'picture';
  return img.hasAttribute('srcset') ? 'srcset' : 'img';
}

/** The URL the page is showing; `<picture>` is covered through its `<img>`. */
export function collectImg(img: HTMLImageElement): CandidateData | null {
  const links = imageLinks(img);
  const shown = img.currentSrc || (img.getAttribute('src') ? img.src : '');
  // A lazy image that has not loaded yet only names its file in a data attribute.
  const url = shown || links.data[0];
  if (!url) return null;

  const candidate: CandidateData = {
    url,
    source: sourceOf(img),
    displayed: renderedSize(img),
    links,
  };
  if (shown && img.complete && img.naturalWidth > 0) {
    candidate.hint = { w: img.naturalWidth, h: img.naturalHeight };
  }
  const alt = img.alt.trim();
  if (alt) candidate.alt = alt;
  return candidate;
}
