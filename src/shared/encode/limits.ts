import type { Size } from '../types.ts';

/** Chrome's canvas limits (HANDOFF §6). */
export const MAX_CANVAS_PIXELS = 268_435_456;
export const MAX_CANVAS_SIDE = 32_767;
/** Vector images are drawn with at least this long edge. */
export const MIN_SVG_LONG_EDGE = 2048;

/** The size itself, or the largest same-shaped size a canvas can hold. */
export function fitToCanvas({ w, h }: Size): Size {
  const scale = Math.min(
    1,
    MAX_CANVAS_SIDE / w,
    MAX_CANVAS_SIDE / h,
    Math.sqrt(MAX_CANVAS_PIXELS / (w * h)),
  );
  if (scale === 1) return { w, h };
  return { w: Math.max(1, Math.floor(w * scale)), h: Math.max(1, Math.floor(h * scale)) };
}

/** An SVG's intrinsic size, scaled up so the long edge is at least 2048 px. */
export function svgRasterSize({ w, h }: Size): Size {
  const scale = Math.max(1, MIN_SVG_LONG_EDGE / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}
