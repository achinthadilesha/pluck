import { hashString } from '../../shared/hash.ts';
import { isLoadable } from '../resolvers/url.ts';
import { collectBackgrounds } from './background.ts';
import { collectCanvas } from './canvas.ts';
import { collectImg } from './img.ts';
import { collectSvg } from './svg.ts';
import type { Candidate, CandidateData } from './types.ts';
import { collectVideoPoster } from './videoPoster.ts';

/** Room for several images per element (layered backgrounds) in one page-order number. */
const PER_ELEMENT = 100;

function ownImage(element: Element): CandidateData | null {
  if (element instanceof HTMLImageElement) return collectImg(element);
  if (element instanceof HTMLCanvasElement) return collectCanvas(element);
  if (element instanceof HTMLVideoElement) return collectVideoPoster(element);
  return null;
}

/**
 * Turns elements into candidates, remembering what it has already reported, so the same page
 * can be looked at again as it changes.
 */
export function createCollector() {
  const positions = new WeakMap<Element, number>();
  /** Drawings are captured once: an animated one would otherwise yield endless new images. */
  const drawn = new WeakSet<Element>();
  /** What each element has already shown. Weak, so removed elements cost nothing. */
  const reported = new WeakMap<Element, Set<string>>();
  const byPosition: WeakRef<Element>[] = [];

  const candidatesFor = (element: Element): CandidateData[] => {
    if (element instanceof SVGElement) {
      // Only the outermost <svg> is an image; its children are parts of it.
      if (!(element instanceof SVGSVGElement) || element.ownerSVGElement) return [];
      if (drawn.has(element)) return [];
      const svg = collectSvg(element);
      if (!svg) return [];
      drawn.add(element);
      return [svg, ...collectBackgrounds(element)];
    }
    const backgrounds = collectBackgrounds(element);
    if (element instanceof HTMLCanvasElement) {
      if (drawn.has(element)) return backgrounds;
      drawn.add(element);
    }
    const own = ownImage(element);
    return own ? [own, ...backgrounds] : backgrounds;
  };

  return {
    /** The element behind a domIndex, if it is still part of the page. */
    elementAt(domIndex: number): Element | null {
      const element = byPosition[Math.floor(domIndex / PER_ELEMENT)]?.deref();
      return element?.isConnected ? element : null;
    },
    /** Whether the element behind a domIndex is still part of the page. */
    isOnPage(domIndex: number): boolean {
      return byPosition[Math.floor(domIndex / PER_ELEMENT)]?.deref()?.isConnected ?? false;
    },
    /** Candidates not reported before. */
    collect(elements: Iterable<Element>): Candidate[] {
      const fresh: Candidate[] = [];
      for (const element of elements) {
        let position = positions.get(element);
        if (position === undefined) {
          position = byPosition.push(new WeakRef(element)) - 1;
          positions.set(element, position);
        }
        const seen = reported.get(element) ?? new Set<string>();
        reported.set(element, seen);
        candidatesFor(element).forEach((data, index) => {
          if (!isLoadable(data.url)) return;
          const domIndex = position * PER_ELEMENT + index;
          const key = `${index} ${hashString(data.url + JSON.stringify(data.links))}`;
          if (seen.has(key)) return;
          seen.add(key);
          fresh.push({ ...data, domIndex });
        });
      }
      return fresh;
    },
  };
}
