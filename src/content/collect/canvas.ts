import { renderedSize } from './dom.ts';
import { noLinks } from './links.ts';
import type { CandidateData } from './types.ts';

export function collectCanvas(canvas: HTMLCanvasElement): CandidateData | null {
  if (canvas.width === 0 || canvas.height === 0) return null;
  let url: string;
  try {
    url = canvas.toDataURL('image/png');
  } catch {
    // Tainted by cross-origin pixels, or handed to a worker: the page cannot read it either.
    return null;
  }
  return {
    url,
    source: 'canvas',
    displayed: renderedSize(canvas),
    hint: { w: canvas.width, h: canvas.height },
    links: noLinks(),
  };
}
