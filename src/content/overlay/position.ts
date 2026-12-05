/* Where the hover button goes. Pure, so it can be tested without a page. */
import type { Size } from '../../shared/types.ts';

export interface Rect {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** "Images ≥ 200 px": the longer side, with room for the button across the shorter one. */
export const HOVER_MIN_LONG = 200;
export const HOVER_MIN_SHORT = 100;

const INSET = 12;
const EDGE = 8;

export function isHoverable({ w, h }: Size): boolean {
  return Math.max(w, h) >= HOVER_MIN_LONG && Math.min(w, h) >= HOVER_MIN_SHORT;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** The pill sits in the image's top right corner, kept inside the window. */
export function pillPosition(image: Rect, pill: Size, viewport: Size) {
  return {
    x: clamp(image.right - INSET - pill.w, EDGE, viewport.w - EDGE - pill.w),
    y: clamp(image.top + INSET, EDGE, viewport.h - EDGE - pill.h),
  };
}

/** The badge sits in the bottom left corner; null when there is no room below the pill. */
export function badgePosition(image: Rect, badge: Size, pillBottom: number, viewport: Size) {
  const x = clamp(image.left + INSET, EDGE, viewport.w - EDGE - badge.w);
  const y = clamp(image.bottom - INSET - badge.h, EDGE, viewport.h - EDGE - badge.h);
  return y < pillBottom + EDGE ? null : { x, y };
}
