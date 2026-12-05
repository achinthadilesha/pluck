// Generates the images used by tests/fixtures/gallery.html. Run: node scripts/fixtures.mjs
// The output is kept in tests/fixtures/images, so this only runs when the fixture list changes.
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const out = new URL('../tests/fixtures/images/', import.meta.url);

/** [file name, width, height] — raster files the browser can encode. */
const RASTER = [
  ['jpg-1.jpg', 1600, 1067],
  ['jpg-2.jpg', 1200, 1800],
  ['jpg-3.jpg', 1024, 768],
  ['jpg-4.jpg', 640, 427],
  ['jpg-5.jpg', 320, 240],
  ['jpg-6.jpg', 200, 150],
  ['png-1.png', 1200, 800],
  ['png-2.png', 800, 800],
  ['png-3.png', 480, 320],
  ['png-4.png', 64, 64],
  ['webp-1.webp', 1920, 1080],
  ['webp-2.webp', 900, 600],
  ['webp-3.webp', 400, 300],
  ['picture.webp', 1400, 933],
  ['picture-fallback.jpg', 700, 466],
  ['set-400.jpg', 400, 267],
  ['set-800.jpg', 800, 534],
  ['bg-1.jpg', 1300, 700],
  ['bg-2.png', 700, 500],
  ['bg-3.webp', 600, 600],
  ['bg-4.jpg', 500, 400],
  ['bg-5.png', 350, 350],
  ['cross-1.jpg', 1500, 1000],
  ['cross-2.png', 720, 480],
  ['shadow.jpg', 560, 560],
];

const SVG = [
  [
    'vector-1.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#7A8450"/><circle cx="900" cy="250" r="120" fill="#fff"/></svg>',
  ],
  [
    'vector-icon.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#46627F"/></svg>',
  ],
];

/** An uncompressed GIF: clearing the code table often keeps every code 9 bits wide. */
function gif(width, height, frames = 1) {
  const codes = [256];
  for (let i = 0; i < width * height; i++) {
    codes.push(((i % width) >> 5) & 1);
    if (i % 200 === 199) codes.push(256);
  }
  codes.push(257);

  const data = [];
  let buffer = 0;
  let bits = 0;
  for (const code of codes) {
    buffer |= code << bits;
    for (bits += 9; bits >= 8; bits -= 8) {
      data.push(buffer & 255);
      buffer >>= 8;
    }
  }
  if (bits > 0) data.push(buffer & 255);

  const word = (n) => [n & 255, n >> 8];
  const palette = new Array(256 * 3).fill(0);
  palette.splice(0, 6, 91, 112, 131, 156, 122, 84);
  const blocks = [];
  for (let i = 0; i < data.length; i += 255) {
    const block = data.slice(i, i + 255);
    blocks.push(block.length, ...block);
  }
  return Buffer.from([
    ...Buffer.from('GIF89a'),
    ...word(width),
    ...word(height),
    0xf7,
    0,
    0,
    ...palette,
    ...Array.from({ length: frames }, () => [
      0x2c,
      0,
      0,
      0,
      0,
      ...word(width),
      ...word(height),
      0,
      8,
      ...blocks,
      0,
    ]).flat(),
    0x3b,
  ]);
}

/** An IPTC "City" record inside Photoshop's APP13 block. */
function iptcSegment() {
  const city = Buffer.from('IPTCSECRET');
  const record = Buffer.concat([Buffer.from([0x1c, 2, 90, 0, city.length]), city]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(record.length);
  // Resource 0x0404 (IPTC) with an empty name, padded to an even length.
  const body = Buffer.concat([
    Buffer.from('Photoshop 3.0\x008BIM'),
    Buffer.from([0x04, 0x04, 0, 0]),
    size,
    record,
    Buffer.alloc(record.length % 2),
  ]);
  const header = Buffer.from([0xff, 0xed, 0, 0]);
  header.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([header, body]);
}

/**
 * Adds camera-style metadata to a JPEG: EXIF with a rotation of 90° and a text standing in
 * for location, and an IPTC block with another.
 */
function withMetadata(jpeg) {
  const secret = Buffer.from('GPSSECRET\0');
  const tiff = Buffer.alloc(38);
  tiff.write('II*\0', 0);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(2, 8);
  // ImageDescription (ASCII), stored after the directory.
  tiff.writeUInt16LE(0x010e, 10);
  tiff.writeUInt16LE(2, 12);
  tiff.writeUInt32LE(secret.length, 14);
  tiff.writeUInt32LE(tiff.length, 18);
  // Orientation 6: rotate 90° clockwise to display.
  tiff.writeUInt16LE(0x0112, 22);
  tiff.writeUInt16LE(3, 24);
  tiff.writeUInt32LE(1, 26);
  tiff.writeUInt16LE(6, 30);
  const body = Buffer.concat([Buffer.from('Exif\0\0'), tiff, secret]);
  const header = Buffer.from([0xff, 0xe1, 0, 0]);
  header.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), header, body, iptcSegment(), jpeg.subarray(2)]);
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const [index, [name, width, height]] of RASTER.entries()) {
    const type = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[name.split('.')[1]];
    const base64 = await page.evaluate(
      async ({ width, height, type, seed }) => {
        const canvas = new OffscreenCanvas(width, height);
        const context = canvas.getContext('2d');
        context.fillStyle = `hsl(${(seed * 47) % 360} 30% 42%)`;
        context.fillRect(0, 0, width, height);
        // Seeded speckles give every file a different, realistic size.
        let state = seed + 1;
        const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
        for (let i = 0; i < 40 + seed * 12; i++) {
          context.fillStyle = `hsl(${random() * 360} 40% 60% / 0.5)`;
          context.fillRect(random() * width, random() * height, width / 12, height / 12);
        }
        const blob = await canvas.convertToBlob({ type, quality: 0.8 });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = '';
        for (const byte of bytes) binary += String.fromCharCode(byte);
        return btoa(binary);
      },
      { width, height, type, seed: index },
    );
    await writeFile(new URL(name, out), Buffer.from(base64, 'base64'));
  }

  // For the download tests: a photo with metadata, and a PNG whose left half is transparent.
  const [photo, cutout] = await page.evaluate(async () => {
    const draw = async (type, paint) => {
      const canvas = new OffscreenCanvas(600, 400);
      paint(canvas.getContext('2d'));
      const bytes = new Uint8Array(await (await canvas.convertToBlob({ type })).arrayBuffer());
      let binary = '';
      for (const byte of bytes) binary += String.fromCharCode(byte);
      return btoa(binary);
    };
    return [
      await draw('image/jpeg', (c) => {
        c.fillStyle = '#2f4858';
        c.fillRect(0, 0, 600, 400);
        c.fillStyle = '#d9a441';
        c.fillRect(40, 40, 200, 120);
      }),
      await draw('image/png', (c) => {
        c.fillStyle = '#c0392b';
        c.fillRect(300, 0, 300, 400);
      }),
    ];
  });
  await writeFile(new URL('exif.jpg', out), withMetadata(Buffer.from(photo, 'base64')));
  await writeFile(new URL('transparent.png', out), Buffer.from(cutout, 'base64'));
} finally {
  await browser.close();
}
for (const [name, markup] of SVG) await writeFile(new URL(name, out), markup);
await writeFile(new URL('anim.gif', out), gif(360, 240));
await writeFile(new URL('frames.gif', out), gif(360, 240, 2));
await writeFile(new URL('pixel.gif', out), gif(1, 1));
// A WordPress-style upload: the resized thumbnail and its original.
const uploads = new URL('../tests/fixtures/wp-content/uploads/', import.meta.url);
await mkdir(uploads, { recursive: true });
await copyFile(new URL('jpg-5.jpg', out), new URL('photo-300x200.jpg', uploads));
await copyFile(new URL('jpg-3.jpg', out), new URL('photo.jpg', uploads));
console.log(`${RASTER.length + SVG.length + 5} files in tests/fixtures/images`);
