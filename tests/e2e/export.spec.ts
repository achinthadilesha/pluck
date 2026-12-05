import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { PDFDict, PDFDocument, PDFName, PDFNumber } from 'pdf-lib';
import type { PDFRawStream } from 'pdf-lib';
import { expect, test } from './extension';
import { cards, openPanel } from './panel';

const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/images/${name}`, import.meta.url));

/** [pixel width, pixel height] as displayed, in the order of tests/fixtures/pdf.html. */
const TWELVE = [
  [1600, 1067],
  [1200, 1800],
  [400, 600], // exif.jpg, rotated
  [1200, 800],
  [600, 400],
  [1920, 1080],
  [900, 600],
  [2048, 1365], // the SVG, drawn large
  [360, 240],
  [1300, 700],
  [800, 800],
  [400, 300],
] as const;

async function selectAll(panel: Page, count: number) {
  await expect(cards(panel)).toHaveCount(count);
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  await panel.getByRole('button', { name: 'Select all visible' }).click();
}

const openOptions = (panel: Page) => panel.getByRole('button', { name: 'Export options' }).click();
const cta = (panel: Page) => panel.locator('.export-cta');

/** The size of the image drawn on each page, as stored in the file. */
function embeddedImages(document: PDFDocument) {
  return document.getPages().map((page) => {
    const objects = page.node.Resources()?.lookup(PDFName.of('XObject'), PDFDict);
    const [reference] = objects?.values() ?? [];
    const stream = document.context.lookup(reference) as PDFRawStream;
    const number = (name: string) => stream.dict.lookup(PDFName.of(name), PDFNumber).asNumber();
    return { width: number('Width'), height: number('Height'), data: stream.contents };
  });
}

test('turns twelve mixed images into one PDF with twelve full-resolution pages', async ({
  context,
  serviceWorker,
  extensionId,
  downloadsDir,
}) => {
  const { panel, errors } = await openPanel({ context, serviceWorker, extensionId }, 'pdf.html');
  await selectAll(panel, 12);
  await openOptions(panel);
  await panel.getByRole('radio', { name: /^PDF/ }).click();
  await expect(cta(panel)).toHaveText('Save 12 images as 1 PDF');
  await expect(panel.getByRole('radio', { name: 'Separate files' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await cta(panel).click();

  await expect(panel.getByRole('heading', { name: '12 images saved' })).toBeVisible();
  await expect(panel.getByText('as PDF, full resolution, in')).toBeVisible();

  const folder = join(downloadsDir, 'Pluck', 'localhost');
  expect(readdirSync(folder)).toEqual(['localhost-01-1600x1067.pdf']);
  const document = await PDFDocument.load(readFileSync(join(folder, 'localhost-01-1600x1067.pdf')));

  expect(document.getPages().map((page) => page.getSize())).toEqual(
    TWELVE.map(([w, h]) => ({ width: w * 0.75, height: h * 0.75 })),
  );
  const images = embeddedImages(document);
  expect(images.map((image) => [image.width, image.height])).toEqual(
    // The rotated photo keeps its stored pixels; its page turns them upright.
    TWELVE.map(([w, h], i) => (i === 2 ? [h, w] : [w, h])),
  );
  // JPEGs go in without re-encoding.
  expect(Buffer.from(images[0]?.data ?? [])).toEqual(fixture('jpg-1.jpg'));
  expect(Buffer.from(images[9]?.data ?? [])).toEqual(fixture('bg-1.jpg'));
  expect(Buffer.from(images[2]?.data ?? []).includes('GPSSECRET')).toBe(false);
  expect(errors).toEqual([]);
});

test('saves one PDF per image, on A4 when chosen', async ({
  context,
  serviceWorker,
  extensionId,
  downloadsDir,
}) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'pdf.html');
  await expect(cards(panel)).toHaveCount(12);
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  await cards(panel).nth(0).click();
  await cards(panel).nth(1).click();
  await openOptions(panel);
  await panel.getByRole('radio', { name: /^PDF/ }).click();
  await panel.getByRole('radio', { name: 'One PDF per image' }).click();
  await panel.getByRole('combobox', { name: 'Page size' }).selectOption('a4');
  await panel.getByRole('combobox', { name: 'Margins' }).selectOption('normal');
  await expect(cta(panel)).toHaveText('Save 2 PDFs');
  await cta(panel).click();
  await expect(panel.getByRole('heading', { name: '2 images saved' })).toBeVisible();

  const folder = join(downloadsDir, 'Pluck', 'localhost');
  expect(readdirSync(folder).sort()).toEqual([
    'localhost-01-1600x1067.pdf',
    'localhost-02-1200x1800.pdf',
  ]);
  const sizes = await Promise.all(
    readdirSync(folder)
      .sort()
      .map(async (name) =>
        (await PDFDocument.load(readFileSync(join(folder, name)))).getPage(0).getSize(),
      ),
  );
  // Landscape for the wide image, portrait for the tall one.
  expect(sizes).toEqual([
    { width: 841.89, height: 595.28 },
    { width: 595.28, height: 841.89 },
  ]);
});

test('bundles into a .zip above 20 images, unless separate files are chosen', async ({
  context,
  serviceWorker,
  extensionId,
  downloadsDir,
}) => {
  // Converting 26 images to JPEG takes longer than the default 5 s on slower machines.
  test.setTimeout(90_000);
  const saved = { timeout: 45_000 };
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');
  await selectAll(panel, 26);
  await openOptions(panel);
  const zip = panel.getByRole('radio', { name: 'One .zip' });
  await expect(zip).toHaveAttribute('aria-checked', 'true');
  await expect(panel.locator('.preview')).toContainText('.zip → localhost-01-');

  await cta(panel).click();
  await expect(panel.getByRole('heading', { name: '26 images saved' })).toBeVisible(saved);
  await expect(panel.getByText('as JPEG in a .zip, full resolution')).toBeVisible();

  const folder = join(downloadsDir, 'Pluck', 'localhost');
  const [archive, ...others] = readdirSync(folder);
  expect(others).toEqual([]);
  expect(archive).toMatch(/^localhost-\d{4}-\d{2}-\d{2}\.zip$/);
  const files = unzipSync(new Uint8Array(readFileSync(join(folder, archive ?? ''))));
  expect(Object.keys(files)).toHaveLength(26);
  expect(Buffer.from(files['localhost-01-1600x1067.jpg'] ?? [])).toEqual(fixture('jpg-1.jpg'));

  await panel.getByRole('button', { name: 'Back to gallery' }).click();
  await openOptions(panel);
  await panel.getByRole('radio', { name: 'Separate files' }).click();
  await cta(panel).click();
  await expect(panel.getByRole('heading', { name: '26 images saved' })).toBeVisible(saved);
  expect(readdirSync(folder)).toHaveLength(27);
});

test('shows the options for each format, previews names and remembers on request', async ({
  context,
  serviceWorker,
  extensionId,
  downloadsDir,
}) => {
  const { panel, errors } = await openPanel({ context, serviceWorker, extensionId }, 'pdf.html');
  await expect(cards(panel)).toHaveCount(12);
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  await cards(panel).nth(0).click();
  await openOptions(panel);

  await expect(panel.getByRole('heading', { name: 'Export options' })).toBeVisible();
  await expect(panel.locator('.export-count')).toContainText('1 image · ');
  await expect(panel.getByRole('slider', { name: 'Quality' })).toHaveValue('92');
  await expect(panel.getByText(/≈ .* total/)).toBeVisible();
  await panel.getByRole('slider', { name: 'Quality' }).fill('70');
  await expect(panel.locator('.quality-value')).toHaveText('70%');
  await expect(panel.locator('.preview b')).toHaveText(
    'Downloads/Pluck/localhost/localhost-01-1600x1067.jpg',
  );

  await panel.getByRole('radio', { name: /^PNG/ }).click();
  await expect(panel.getByText('Lossless, keeps transparency. Files already')).toBeVisible();
  await expect(panel.getByRole('slider')).toHaveCount(0);

  const name = panel.getByRole('textbox', { name: 'File name' });
  await name.fill('shot-');
  await panel.getByRole('button', { name: 'Insert {original}' }).click();
  await expect(name).toHaveValue('shot-{original}');
  await expect(panel.locator('.preview b')).toHaveText('Downloads/Pluck/localhost/shot-jpg-1.png');

  await panel.getByRole('checkbox', { name: 'Remember these settings' }).check();
  await expect
    .poll(() => serviceWorker.evaluate(async () => chrome.storage.sync.get('settings')))
    .toMatchObject({
      settings: { defaultFormat: 'PNG', jpegQuality: 70, filenamePattern: 'shot-{original}' },
    });

  await cta(panel).click();
  await expect(panel.getByRole('heading', { name: '1 image saved' })).toBeVisible();
  expect(readdirSync(join(downloadsDir, 'Pluck', 'localhost'))).toEqual(['shot-jpg-1.png']);

  // A freshly opened panel starts from what was remembered.
  await panel.reload();
  await expect(panel.getByRole('radio', { name: 'PNG' })).toHaveAttribute('aria-checked', 'true');
  await panel.getByRole('button', { name: 'Export options' }).click();
  await expect(panel.getByRole('textbox', { name: 'File name' })).toHaveValue('shot-{original}');
  await panel.getByRole('button', { name: 'Back to gallery' }).click();
  await expect(cards(panel)).toHaveCount(12);
  expect(errors).toEqual([]);
});
