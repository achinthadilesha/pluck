/*
 * Reads what a file really is from its bytes. Servers can send a different format than the
 * URL or header suggests, and "keep original" must never save one format under another's name.
 */

const ascii = (bytes: Uint8Array, from: number, length: number) =>
  String.fromCharCode(...bytes.subarray(from, from + length));

const startsWith = (bytes: Uint8Array, signature: number[]) =>
  signature.every((value, i) => bytes[i] === value);

function isSvg(bytes: Uint8Array): boolean {
  const head = new TextDecoder().decode(bytes.subarray(0, 4096));
  // The first element, after any XML declaration, comments and doctype, must be <svg>.
  // TextDecoder has already dropped any byte order mark.
  const body = head.replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE\s+svg[^>]*>/gi, '');
  return /^\s*<(\w+:)?svg[\s/>]/i.test(body);
}

/** The image type of these bytes, or null when they are not a supported image. */
export function sniffMime(bytes: Uint8Array): string | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (ascii(bytes, 0, 4) === 'GIF8') return 'image/gif';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'image/webp';
  if (ascii(bytes, 4, 4) === 'ftyp' && /^avi[fs]$/.test(ascii(bytes, 8, 4))) return 'image/avif';
  return isSvg(bytes) ? 'image/svg+xml' : null;
}

function gifHasSeveralFrames(bytes: Uint8Array): boolean {
  const tableSize = (flags: number) => (flags & 0x80 ? 3 * 2 ** ((flags & 0x07) + 1) : 0);
  const skipBlocks = (from: number) => {
    let i = from;
    while (i < bytes.length && bytes[i] !== 0) i += (bytes[i] ?? 0) + 1;
    return i + 1;
  };
  let i = 13 + tableSize(bytes[10] ?? 0);
  let frames = 0;
  while (i < bytes.length) {
    const kind = bytes[i];
    if (kind === 0x21) i = skipBlocks(i + 2);
    else if (kind === 0x2c) {
      if (++frames > 1) return true;
      i = skipBlocks(i + 10 + tableSize(bytes[i + 9] ?? 0) + 1);
    } else break;
  }
  return false;
}

function pngHasAnimation(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // An animation chunk must come before the first image data.
  for (let i = 8; i + 8 <= bytes.length; i += 12 + view.getUint32(i)) {
    const type = ascii(bytes, i + 4, 4);
    if (type === 'acTL') return true;
    if (type === 'IDAT') break;
  }
  return false;
}

export function isAnimated(bytes: Uint8Array, mime: string): boolean {
  if (mime === 'image/gif') return gifHasSeveralFrames(bytes);
  if (mime === 'image/png') return pngHasAnimation(bytes);
  if (mime === 'image/webp') {
    return ascii(bytes, 12, 4) === 'VP8X' && ((bytes[20] ?? 0) & 0x02) !== 0;
  }
  return mime === 'image/avif' && ascii(bytes, 8, 4) === 'avis';
}
