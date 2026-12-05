/** Supported image types and their short labels, in the order the filter chips use. */
export const IMAGE_TYPES = {
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'image/svg+xml': 'SVG',
  'image/gif': 'GIF',
  'image/avif': 'AVIF',
} as const;

export type ImageMime = keyof typeof IMAGE_TYPES;

const ALIASES: Record<string, ImageMime> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
};

const EXTENSIONS: Record<string, ImageMime> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  gif: 'image/gif',
  avif: 'image/avif',
};

export function isSupportedMime(mime: string): mime is ImageMime {
  return Object.hasOwn(IMAGE_TYPES, mime);
}

/** "Image/JPG; charset=x" → "image/jpeg". Returns null for anything that is not an image. */
export function toImageMime(contentType: string | null): string | null {
  const type = contentType?.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!type.startsWith('image/')) return null;
  return ALIASES[type] ?? type;
}

/** Best guess from a data: header or file extension, for images that could not be read. */
export function mimeFromUrl(url: string): ImageMime | null {
  if (url.startsWith('data:')) {
    const mime = toImageMime(url.slice(5, url.indexOf(',')));
    return mime && isSupportedMime(mime) ? mime : null;
  }
  const path = url.split(/[?#]/)[0] ?? '';
  const extension = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase() ?? '';
  return Object.hasOwn(EXTENSIONS, extension) ? (EXTENSIONS[extension] ?? null) : null;
}

export function typeLabel(mime: string): string {
  return isSupportedMime(mime) ? IMAGE_TYPES[mime] : 'Image';
}
