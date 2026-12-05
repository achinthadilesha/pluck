import type { Size } from './types.ts';

function attribute(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return match?.[1] ?? match?.[2];
}

function pixels(value: string | undefined): number | null {
  const match = /^\s*(\d*\.?\d+)\s*(px)?\s*$/i.exec(value ?? '');
  return match ? Number(match[1]) : null;
}

/**
 * Intrinsic size of an SVG file: its width/height in pixels, else its viewBox.
 * Text-based because the service worker has no DOMParser.
 */
export function svgSize(source: string): Size | null {
  const tag = /<svg\b(?:[^>"']|"[^"]*"|'[^']*')*>/i.exec(source)?.[0];
  if (!tag) return null;

  const width = pixels(attribute(tag, 'width'));
  const height = pixels(attribute(tag, 'height'));
  if (width && height) return { w: Math.round(width), h: Math.round(height) };

  const box = attribute(tag, 'viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  const w = Math.round(box?.[2] ?? 0);
  const h = Math.round(box?.[3] ?? 0);
  return w > 0 && h > 0 ? { w, h } : null;
}
