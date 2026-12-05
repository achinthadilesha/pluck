import { wrappingImageLink } from '../resolvers/anchor.ts';
import { dataAttributeValues } from '../resolvers/dataAttrs.ts';
import { largestInSrcset } from '../resolvers/srcset.ts';
import type { Links } from '../resolvers/types.ts';
import { toAbsolute } from '../resolvers/url.ts';

export const noLinks = (): Links => ({ srcset: [], anchor: null, data: [] });

function absoluteAll(values: readonly (string | null)[], base: string): string[] {
  const urls = values.map((value) => (value ? toAbsolute(value, base) : null));
  return [...new Set(urls.filter((url): url is string => url !== null))];
}

/** The <img> itself and, inside a <picture>, its <source> elements. */
function withSources(img: HTMLImageElement): Element[] {
  const parent = img.parentElement;
  if (!(parent instanceof HTMLPictureElement)) return [img];
  return [...parent.querySelectorAll(':scope > source'), img];
}

export function imageLinks(img: HTMLImageElement): Links {
  const elements = withSources(img);
  const srcsets = elements.map((element) => largestInSrcset(element.getAttribute('srcset') ?? ''));
  const data = elements.flatMap((element) =>
    dataAttributeValues((name) => element.getAttribute(name)),
  );
  return {
    srcset: absoluteAll(srcsets, img.baseURI),
    anchor: wrappingImageLink(img),
    data: absoluteAll(data, img.baseURI),
  };
}

/** Links for an element whose picture is its (single) CSS background. */
export function backgroundLinks(element: Element): Links {
  const data = dataAttributeValues((name) => element.getAttribute(name));
  return {
    srcset: [],
    anchor: wrappingImageLink(element),
    data: absoluteAll(data, element.baseURI),
  };
}
