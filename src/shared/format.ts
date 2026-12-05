import type { Size } from './types.ts';

export function formatDimensions({ w, h }: Size): string {
  return `${w} × ${h}`;
}

/** Decimal units, matching what Finder shows for the saved file: "24 KB", "6.8 MB", "214 MB". */
export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 99_500) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
  const mb = bytes / 1_000_000;
  if (mb < 99.95) return `${mb.toFixed(1)} MB`;
  if (mb < 999.5) return `${Math.round(mb)} MB`;
  return `${(mb / 1000).toFixed(1)} GB`;
}

/** "21.6 / 48.2 MB": both numbers in the total's unit. */
export function formatByteProgress(loaded: number, total: number): string {
  const [, unit = 'KB'] = formatBytes(total).split(' ');
  const size = { KB: 1000, MB: 1_000_000, GB: 1_000_000_000 }[unit] ?? 1000;
  const value = loaded / size;
  const shown = unit === 'KB' || value >= 99.95 ? String(Math.round(value)) : value.toFixed(1);
  return `${shown} / ${formatBytes(total)}`;
}

/** "https://www.unsplash.com/s/photos/mountains?x=1" → "unsplash.com/s/photos/mountains". */
export function formatPageUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return url;
  const host = parsed.host.replace(/^www\./, '');
  return `${host}${parsed.pathname.replace(/\/$/, '')}`;
}
