// Renders the header logo to the manifest PNG icons. Run: node scripts/icons.mjs
// The output is committed to assets/icons, so this only needs to run when the logo changes.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const root = new URL('../', import.meta.url);
const tokens = await readFile(new URL('src/styles/tokens.css', root), 'utf8');

function token(name) {
  const value = tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1];
  if (!value) throw new Error(`Token --${name} not found in tokens.css`);
  return value.trim();
}

// The Chrome Web Store asks for a 96 px drawing inside the 128 px icon.
const viewBox = (size) => {
  if (size !== 128) return '0 0 28 28';
  const margin = (28 * 16) / 96;
  return `${-margin} ${-margin} ${28 + 2 * margin} ${28 + 2 * margin}`;
};

const svg = (size) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox(size)}">
  <rect width="28" height="28" rx="8" fill="${token('accent')}"/>
  <path d="M14 7v10m0 0l-4-4m4 4l4-4M9 21h10" stroke="${token('on-accent')}" stroke-width="2.2"
    fill="none" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<body style="margin:0">${svg(size)}</body>`);
    const png = await page.screenshot({ omitBackground: true });
    await writeFile(new URL(`assets/icons/icon-${size}.png`, root), png);
    console.log(`assets/icons/icon-${size}.png`);
  }
} finally {
  await browser.close();
}
