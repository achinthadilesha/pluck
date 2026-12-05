import { renderedSize } from './dom.ts';
import { noLinks } from './links.ts';
import type { CandidateData } from './types.ts';

/** Serializes a rendered inline `<svg>` into a standalone SVG data URL. */
export function collectSvg(svg: SVGSVGElement): CandidateData | null {
  const displayed = renderedSize(svg);
  // Zero-sized SVGs are sprite sheets and definitions, not pictures.
  if (displayed.w === 0 || displayed.h === 0) return null;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('width', String(displayed.w));
  clone.setAttribute('height', String(displayed.h));
  // `currentColor` would otherwise turn black outside the page.
  clone.style.color = getComputedStyle(svg).color;

  const markup = new XMLSerializer().serializeToString(clone);
  const candidate: CandidateData = {
    url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`,
    source: 'svg',
    displayed,
    hint: displayed,
    links: noLinks(),
  };
  const label = svg.getAttribute('aria-label') ?? svg.querySelector(':scope > title')?.textContent;
  if (label?.trim()) candidate.alt = label.trim();
  return candidate;
}
