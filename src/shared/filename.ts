/* File and folder names (HANDOFF §6). The Export options preview (M4) uses the same functions. */

export interface NameValues {
  site: string;
  /** 1-based position among the images being saved. */
  index: number;
  /** How many images are being saved, which sets the zero padding. */
  total: number;
  width: number;
  height: number;
  /** The source file's name without extension. */
  original: string;
  alt: string;
  date: Date;
}

const MAX_CHARS = 120;
/** File systems limit bytes, not characters; this leaves room for " (1)". */
const MAX_BYTES = 240;

/* The characters in HANDOFF §6, plus those Chrome's download API also refuses. */
const FORBIDDEN = /[/\\?%*:|"<>~\p{Cc}\p{Cf}]+/gu;
const RESERVED_ON_WINDOWS = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

/** The page's host without "www.", used for {site}. */
export function siteName(pageUrl: string): string {
  try {
    return new URL(pageUrl).hostname.replace(/^www\./, '') || 'local';
  } catch {
    return 'local';
  }
}

/** "https://a.test/p/Red%20fox.jpg?w=2" → "Red fox". */
export function originalName(url: string): string {
  if (/^(data|blob):/i.test(url)) return 'image';
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return 'image';
  }
  const last = path.replace(/\/+$/, '').split('/').pop() ?? '';
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch {
    // Not valid percent-encoding: keep the text as it is.
  }
  return name.replace(/\.[a-z0-9]{2,5}$/i, '') || 'image';
}

function truncate(name: string, chars: number, bytes: number): string {
  const encoder = new TextEncoder();
  let result = '';
  let size = 0;
  // Iterating by code point never splits a surrogate pair.
  for (const [index, char] of Array.from(name).entries()) {
    size += encoder.encode(char).length;
    if (index >= chars || size > bytes) break;
    result += char;
  }
  return result;
}

/** Makes one path segment safe to use as a file or folder name. May return ''. */
export function sanitize(segment: string, maxChars = MAX_CHARS): string {
  const cleaned = segment.replace(FORBIDDEN, '-').replace(/\s+/g, ' ');
  // No leading dots (hidden files), no trailing dots or spaces (invalid on Windows).
  const trimmed = truncate(cleaned.replace(/^[\s.]+/, ''), maxChars, MAX_BYTES).replace(
    /[\s.]+$/,
    '',
  );
  return RESERVED_ON_WINDOWS.test(trimmed) ? `_${trimmed}` : trimmed;
}

function isoDate(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function fill(pattern: string, values: NameValues): string {
  const digits = Math.max(2, String(values.total).length);
  const tokens: Record<string, string> = {
    site: values.site,
    index: String(values.index).padStart(digits, '0'),
    width: String(values.width),
    height: String(values.height),
    original: values.original,
    alt: values.alt.trim(),
    date: isoDate(values.date),
  };
  // An empty value takes the separator next to it along, so no "--" or dangling "-" is left.
  return pattern
    .replace(/([-_ ]?)\{(\w+)\}/g, (match, separator: string, key: string) => {
      const value = Object.hasOwn(tokens, key) ? tokens[key] : undefined;
      if (value === undefined) return match;
      return value === '' ? '' : `${separator}${value}`;
    })
    .replace(/^[-_ ]+/, '');
}

export function fileName(pattern: string, values: NameValues, extension: string): string {
  const base = sanitize(fill(pattern, values), MAX_CHARS - extension.length - 1);
  return `${base || `image-${values.index}`}.${extension}`;
}

/** "Pluck/{site}" → "Pluck/unsplash.com", relative to the Downloads folder. */
export function folderPath(pattern: string, values: NameValues): string {
  return pattern
    .split(/[/\\]/)
    .map((segment) => sanitize(fill(segment, values)))
    .filter(Boolean)
    .join('/');
}
