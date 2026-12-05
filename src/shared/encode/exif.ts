/*
 * Removes metadata from a JPEG byte by byte, without touching the image data. The APP1
 * segments (EXIF and XMP: location, camera, dates) and APP13 (IPTC: place names, caption,
 * credit, plus any other Photoshop data in that block) go. The rotation setting is written
 * back, because without it many phone photos would show sideways.
 */

const APP0 = 0xe0;
const APP1 = 0xe1;
/** Photoshop's block, where IPTC lives. */
const APP13 = 0xed;
const START_OF_SCAN = 0xda;
const ORIENTATION_TAG = 0x0112;
const SHORT = 3;

const isExif = (segment: Uint8Array) =>
  String.fromCharCode(...segment.subarray(4, 10)) === 'Exif\0\0';

/** The EXIF orientation (1–8) of an APP1 segment, or null. */
function orientationOf(segment: Uint8Array): number | null {
  // Marker (2), length (2), "Exif\0\0" (6), then a TIFF block.
  const tiff = segment.subarray(10);
  if (!isExif(segment) || tiff.length < 8) return null;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const little = view.getUint16(0) === 0x4949;
  const directory = view.getUint32(4, little);
  if (directory + 2 > tiff.length) return null;

  const entries = view.getUint16(directory, little);
  for (let i = 0; i < entries; i++) {
    const entry = directory + 2 + i * 12;
    if (entry + 12 > tiff.length) break;
    if (view.getUint16(entry, little) !== ORIENTATION_TAG) continue;
    if (view.getUint16(entry + 2, little) !== SHORT) return null;
    const value = view.getUint16(entry + 8, little);
    return value >= 1 && value <= 8 ? value : null;
  }
  return null;
}

/** An EXIF segment that holds the orientation and nothing else. */
function orientationSegment(orientation: number): Uint8Array {
  // prettier-ignore
  return new Uint8Array([
    0xff, APP1, 0x00, 0x22,
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // "Exif\0\0"
    0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08, // big-endian TIFF, directory at 8
    0x00, 0x01, // one entry
    0x01, 0x12, 0x00, SHORT, 0x00, 0x00, 0x00, 0x01, 0x00, orientation, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, // no further directory
  ]);
}

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

/** The EXIF orientation of a JPEG, 1 when it has none. */
export function readOrientation(bytes: Uint8Array): number {
  let i = 2;
  while (i + 4 <= bytes.length && bytes[i] === 0xff) {
    const marker = bytes[i + 1] ?? 0;
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker === START_OF_SCAN) break;
    const end = i + 2 + (((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0));
    if (end <= i + 2 || end > bytes.length) break;
    const orientation = marker === APP1 ? orientationOf(bytes.subarray(i, end)) : null;
    if (orientation !== null) return orientation;
    i = end;
  }
  return 1;
}

/** Returns null when the file's structure cannot be followed, so nothing was removed. */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const kept: Uint8Array[] = [];
  let orientation: number | null = null;
  let i = 2;

  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1] ?? 0;
    // Any number of 0xFF fill bytes may precede a marker.
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker === START_OF_SCAN) {
      // Compressed image data from here to the end: copied untouched.
      const rotation =
        orientation !== null && orientation !== 1 ? orientationSegment(orientation) : null;
      // A JFIF header, if present, has to stay first.
      const head = kept[0]?.[1] === APP0 ? 1 : 0;
      if (rotation) kept.splice(head, 0, rotation);
      return concat([bytes.subarray(0, 2), ...kept, bytes.subarray(i)]);
    }
    const length = ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0);
    const end = i + 2 + length;
    if (length < 2 || end > bytes.length) return null;
    const segment = bytes.subarray(i, end);
    if (marker === APP1) orientation ??= orientationOf(segment);
    else if (marker !== APP13) kept.push(segment);
    i = end;
  }
  return null;
}
