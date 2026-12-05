import { readFileSync, statSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './extension';
import { cards, labels, minimum, openPanel, storeSettings } from './panel';

/** Every image the fixture should list, as "width × height TYPE". */
const ALL = [
  ...['1600 × 1067', '1200 × 1800', '1024 × 768', '640 × 427', '320 × 240', '200 × 150'].map(
    (size) => `${size} JPG`,
  ),
  ...['1200 × 800', '800 × 800', '480 × 320', '64 × 64'].map((size) => `${size} PNG`),
  ...['1920 × 1080', '900 × 600', '400 × 300'].map((size) => `${size} WebP`),
  '360 × 240 GIF',
  '1200 × 800 SVG', // vector-1.svg
  '24 × 24 SVG', // vector-icon.svg
  '1400 × 933 WebP', // <picture>
  '800 × 534 JPG, upgraded to HD', // srcset: the larger candidate
  '1300 × 700 JPG', // CSS background
  '700 × 500 PNG', // ::before
  '600 × 600 WebP', // ::after
  '500 × 400 JPG', // layered backgrounds
  '350 × 350 PNG',
  '600 × 400 SVG', // inline
  '48 × 48 SVG', // inline icon
  '1500 × 1000 JPG', // other origin
  '720 × 480 PNG', // other origin, CSS background
  '330 × 220 PNG', // data:
  '420 × 280 PNG', // blob:
  '560 × 560 JPG', // shadow root
];

const longEdge = (label: string) => Math.max(...label.split(' ').map(Number).filter(Boolean));
const atLeast = (min: number) => ALL.filter((label) => longEdge(label) >= min);
const area = (label: string) => {
  const [w, , h] = label.split(' ').map(Number);
  return (w ?? 0) * (h ?? 0);
};
const fileSize = (name: string) =>
  statSync(new URL(`../fixtures/images/${name}`, import.meta.url)).size;
const megabytes = (bytes: number) =>
  bytes < 99_500 ? `${Math.round(bytes / 1000)} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;

// The fixture includes two icon-sized SVGs, which are listed only when asked for.
test.beforeEach(async ({ serviceWorker }) => {
  await storeSettings(serviceWorker, { includeIconsSvg: true });
});

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A card by its name without the file size: "1600 × 1067 JPG" or "800 × 534 JPG, upgraded to HD". */
const card = (panel: Page, label: string) => {
  const [type = '', ...rest] = label.split(',');
  const note = rest.length ? `,${rest.join(',')}` : '';
  return panel.getByRole('button', {
    name: new RegExp(`^Select ${escapeRegExp(type)}( · [\\d.,]+ [KMG]?B)?${escapeRegExp(note)}$`),
  });
};
const chip = (panel: Page, name: string | RegExp) =>
  panel.getByRole('region', { name: 'Filter by type' }).getByRole('button', { name });
const footerCount = (panel: Page) => panel.locator('.footer-count');

test('lists all 30 fixture images and hides duplicates and junk', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { panel, errors } = await openPanel(
    { context, serviceWorker, extensionId },
    'gallery.html',
  );
  await minimum(panel).selectOption('0');

  await expect(cards(panel)).toHaveCount(30);
  expect((await labels(panel)).sort()).toEqual([...ALL].sort());
  await expect(panel.getByText('30images found')).toBeVisible();
  await expect(panel.getByText('1upgraded to HD')).toBeVisible();
  await expect(panel.getByText('Duplicates hidden · 3')).toBeVisible();
  await expect(panel.locator('.page-url')).toHaveText('localhost:4173/gallery.html');
  await expect(chip(panel, 'All 30')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('shows a thumbnail and the file size on every card', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');
  await minimum(panel).selectOption('0');
  await expect(cards(panel)).toHaveCount(30);

  // Read by the page (same origin) and by the service worker (other origin).
  await expect(card(panel, '1600 × 1067 JPG')).toContainText(
    `JPG · ${megabytes(fileSize('jpg-1.jpg'))}`,
  );
  await expect(card(panel, '1500 × 1000 JPG')).toContainText(
    `JPG · ${megabytes(fileSize('cross-1.jpg'))}`,
  );
  await expect(card(panel, '720 × 480 PNG')).toContainText(
    `PNG · ${megabytes(fileSize('cross-2.png'))}`,
  );
  await expect(panel.locator('.card-meta', { hasNotText: '·' })).toHaveCount(0);

  // Thumbnails decode, including data: URLs that started as blob: and inline SVG.
  for (const image of await panel.locator('.card-image').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth))
      .toBeGreaterThan(0);
  }
});

test('filters by minimum size and type', async ({ context, serviceWorker, extensionId }) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');

  // 300 px is the default.
  await expect(minimum(panel)).toHaveValue('300');
  await expect(cards(panel)).toHaveCount(atLeast(300).length);
  for (const min of [500, 1000, 300]) {
    await minimum(panel).selectOption(String(min));
    await expect(cards(panel)).toHaveCount(atLeast(min).length);
    await expect(panel.getByText(`${atLeast(min).length}images found`)).toBeVisible();
    await expect(chip(panel, `All ${atLeast(min).length}`)).toBeVisible();
  }

  await minimum(panel).selectOption('0');
  const counts = { JPG: 11, PNG: 9, WebP: 5, SVG: 4, GIF: 1 };
  for (const [type, count] of Object.entries(counts)) {
    await chip(panel, `${type} ${count}`).click();
    await expect(cards(panel)).toHaveCount(count);
    expect((await labels(panel)).every((label) => label.split(',')[0]?.endsWith(type))).toBe(true);
  }
  await expect(panel.getByRole('button', { name: /^AVIF/ })).toHaveCount(0);

  // A type with nothing left at this size says so.
  await minimum(panel).selectOption('1000');
  await expect(panel.getByRole('status')).toHaveText('No images match these filters.');
});

test('sorts by size, page order and file size', async ({ context, serviceWorker, extensionId }) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');
  await minimum(panel).selectOption('0');
  await expect(cards(panel)).toHaveCount(30);
  const sort = panel.getByRole('combobox', { name: 'Sort' });

  const areas = (await labels(panel)).map(area);
  expect(areas).toEqual([...areas].sort((a, b) => b - a));

  await sort.selectOption('page');
  expect((await labels(panel)).slice(0, 4)).toEqual(ALL.slice(0, 4));
  expect((await labels(panel)).at(-1)).toBe('560 × 560 JPG');

  await sort.selectOption('file-size');
  const bytes = (await panel.locator('.card-meta').allTextContents()).map((text) => {
    const [value, unit] = (text.split('· ')[1] ?? '').split(' ');
    return Number(value) * (unit === 'MB' ? 1_000_000 : 1000);
  });
  expect(bytes).toEqual([...bytes].sort((a, b) => b - a));
});

test('selection count, size and button label stay in step', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');
  const download = panel.locator('.footer-download');
  const selectAll = panel.getByRole('button', { name: 'Select all visible' });

  await expect(footerCount(panel)).toHaveText('0 selected · 0 KB');
  await expect(download).toHaveText('Select images to download');
  await expect(download).toBeDisabled();

  await card(panel, '1600 × 1067 JPG').click();
  await card(panel, '1920 × 1080 WebP').click();
  const two = megabytes(fileSize('jpg-1.jpg') + fileSize('webp-1.webp'));
  await expect(footerCount(panel)).toHaveText(`2 selected · ${two}`);
  await expect(download).toHaveText('Download 2 as JPEG');
  await expect(card(panel, '1600 × 1067 JPG')).toHaveAttribute('aria-pressed', 'true');

  await panel.getByRole('radio', { name: 'PDF' }).click();
  await expect(download).toHaveText('Save 2 as PDF');
  await panel.keyboard.press('ArrowRight');
  await expect(panel.getByRole('radio', { name: 'PNG' })).toBeFocused();
  await expect(download).toHaveText('Download 2 as PNG');

  // Hidden by a filter: still selected, not counted.
  await chip(panel, /^WebP/).click();
  await expect(footerCount(panel)).toContainText('1 selected');
  await chip(panel, /^All/).click();
  await expect(footerCount(panel)).toContainText('2 selected');

  await selectAll.click();
  await expect(footerCount(panel)).toContainText(`${atLeast(300).length} selected`);
  await expect(selectAll).toHaveAttribute('aria-pressed', 'true');
  await selectAll.click();
  await expect(footerCount(panel)).toHaveText('0 selected · 0 KB');
});

test('rescans on request and when the page reloads, clearing the selection', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { site, panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');

  await card(panel, '1600 × 1067 JPG').click();
  await panel.getByRole('button', { name: 'Rescan page' }).click();
  await expect(footerCount(panel)).toHaveText('0 selected · 0 KB');
  await expect(cards(panel)).toHaveCount(atLeast(300).length);

  await card(panel, '1600 × 1067 JPG').click();
  await site.reload();
  await expect(footerCount(panel)).toHaveText('0 selected · 0 KB');
  await expect(cards(panel)).toHaveCount(atLeast(300).length);
});

test('keeps cards full height and shows their focus ring', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');
  await expect(cards(panel)).toHaveCount(atLeast(300).length);

  const heights = await panel
    .locator('.card')
    .evaluateAll((all) => all.map((node) => node.getBoundingClientRect().height));
  expect(Math.min(...heights)).toBeGreaterThan(150);

  await cards(panel).first().focus();
  await panel.keyboard.press('Shift+Tab');
  await panel.keyboard.press('Tab');
  await expect(panel.locator('.card').first()).not.toHaveCSS('box-shadow', 'none');

  for (const [width, columns] of [
    [320, 1],
    [400, 2],
    [600, 3],
  ] as const) {
    await panel.setViewportSize({ width, height: 800 });
    const template = await panel
      .locator('.grid')
      .evaluate((node) => getComputedStyle(node).gridTemplateColumns);
    expect(template.split(' ')).toHaveLength(columns);
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test('leaves icon-sized SVGs out by default', async ({ context, serviceWorker, extensionId }) => {
  await storeSettings(serviceWorker, {});
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');
  await minimum(panel).selectOption('0');

  await expect(cards(panel)).toHaveCount(28);
  await expect(chip(panel, 'SVG 2')).toBeVisible();
});

test('says when a page cannot be scanned', async ({ context, extensionId }) => {
  const panel = await context.newPage();
  await panel.goto(`chrome-extension://${extensionId}/src/sidepanel/sidepanel.html`);
  await expect(panel.getByRole('heading', { name: 'Can’t scan this page' })).toBeVisible();
});

test('the shipped manifest exposes no files to web pages', () => {
  const manifest: Record<string, unknown> = JSON.parse(
    readFileSync(new URL('../../dist/manifest.json', import.meta.url), 'utf8'),
  );
  expect(manifest).not.toHaveProperty('web_accessible_resources');
});
