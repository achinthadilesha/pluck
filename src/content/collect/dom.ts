import type { Size } from '../../shared/types.ts';

export function renderedSize(element: Element): Size {
  const rect = element.getBoundingClientRect();
  return { w: Math.round(rect.width), h: Math.round(rect.height) };
}
