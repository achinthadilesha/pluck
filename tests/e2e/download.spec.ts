import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from './extension';
import { cards, openPanel } from './panel';

const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/images/${name}`, import.meta.url));

/** Opens the download page, orders the gallery like the page and selects everything. */
async function selectAll(panel: Page, format: 'PNG' | 'JPEG', count: number) {
  await expect(cards(panel)).toHaveCount(count);
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  await panel.getByRole('button', { name: 'Select all visible' }).click();
  await panel.getByRole('radio', { name: format }).click();
}

/** Size of a saved image, and the color of one pixel, as a browser decodes it. */
async function inspect(panel: Page, path: string, x = 0, y = 0) {
  const bytes = readFileSync(path).toString('base64');
  return panel.evaluate(
    async ([data, px, py]) => {
      const blob = await (await fetch(`data:application/octet-stream;base64,${data}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
      context?.drawImage(bitmap, 0, 0);
      const pixel = [...(context?.getImageData(Number(px), Number(py), 1, 1).data ?? [])];
      return { size: `${bitmap.width}x${bitmap.height}`, pixel };
    },
    [bytes, x, y] as const,
  );
}

const done = (panel: Page) => panel.getByRole('heading', { name: 'Done' });

test('saves JPEGs into Pluck/{site} with the right names, sizes and bytes', async ({
  context,
  serviceWorker,
  extensionId,
  downloadsDir,
}) => {
  const { panel, errors } = await openPanel(
    { context, serviceWorker, extensionId },
    'download.html',
  );
  await selectAll(panel, 'JPEG', 8);
  await expect(panel.locator('.footer-download')).toHaveText('Download 8 as JPEG');
  await panel.locator('.footer-download').click();

  await expect(done(panel)).toBeVisible();
  await expect(panel.getByRole('heading', { name: '7 of 8 images saved' })).toBeVisible();
  await expect(panel.getByText('as JPEG, full resolution, in')).toBeVisible();
  await expect(panel.getByText('Downloads / Pluck / localhost')).toBeVisible();

  const folder = join(downloadsDir, 'Pluck', 'localhost');
  expect(readdirSync(folder).sort()).toEqual([
    'localhost-01-400x600.jpg',
    'localhost-02-600x400.jpg',
    'localhost-03-900x600.jpg',
    'localhost-04-2048x1365.jpg',
    'localhost-05-360x240.jpg',
    'localhost-06-1600x1067.jpg',
    'localhost-07-1024x768.jpg',
  ]);
  const saved = (name: string) => join(folder, name);

  // JPEG sources keep their bytes.
  expect(readFileSync(saved('localhost-06-1600x1067.jpg'))).toEqual(fixture('jpg-1.jpg'));
  // This one needed the page's referrer: the extension on its own is refused.
  expect(
    await panel.evaluate(async () => {
      const response = await fetch('http://localhost:4173/protected/jpg-3.jpg', {
        cache: 'no-store',
      });
      return response.status;
    }),
  ).toBe(403);
  expect(readFileSync(saved('localhost-07-1024x768.jpg'))).toEqual(fixture('jpg-3.jpg'));

  // Metadata is gone, the image data is untouched and the photo still stands upright.
  const original = fixture('exif.jpg');
  const stripped = readFileSync(saved('localhost-01-400x600.jpg'));
  expect(original.includes('GPSSECRET')).toBe(true);
  expect(stripped.includes('GPSSECRET')).toBe(false);
  expect(original.includes('IPTCSECRET')).toBe(true);
  expect(stripped.includes('IPTCSECRET')).toBe(false);
  const scan = (bytes: Buffer) => bytes.subarray(bytes.indexOf(Buffer.from([0xff, 0xda])));
  expect(scan(stripped)).toEqual(scan(original));
  expect((await inspect(panel, saved('localhost-01-400x600.jpg'))).size).toBe('400x600');

  // Transparency becomes white; the opaque half keeps its color.
  const clear = await inspect(panel, saved('localhost-02-600x400.jpg'), 50, 200);
  const solid = await inspect(panel, saved('localhost-02-600x400.jpg'), 550, 200);
  expect(clear.pixel.slice(0, 3).every((channel) => channel > 250)).toBe(true);
  expect(solid.pixel[0]).toBeGreaterThan(150);
  expect(solid.pixel[1]).toBeLessThan(90);

  for (const name of readdirSync(folder)) {
    expect(readFileSync(saved(name)).subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    expect((await inspect(panel, saved(name))).size).toBe(name.split(/-|\./)[2]);
  }

  const notices = panel.locator('.done-notices li');
  await expect(notices).toHaveText([
    '1 image had no larger version. It was saved at the size shown on the page (1600 × 1067).',
    '1 image couldn’t be saved. The site refused the download or the file couldn’t be read.',
    '1 animation was saved as a still. Only the first frame can be converted.',
  ]);

  await panel.evaluate(() => {
    chrome.downloads.show = (id) => void (document.body.dataset['shown'] = String(id));
  });
  await panel.getByRole('button', { name: 'Show in folder' }).click();
  await expect(panel.locator('body')).toHaveAttribute('data-shown', /^\d+$/);

  await panel.getByRole('button', { name: 'Back to gallery' }).click();
  await expect(cards(panel)).toHaveCount(8);
  await expect(panel.locator('.footer-count')).toContainText('8 selected');
  expect(errors).toEqual([]);
});

test('saves PNGs, keeping PNG files byte for byte and never overwriting', async ({
  context,
  serviceWorker,
  extensionId,
  downloadsDir,
}) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'download.html');
  await expect(cards(panel)).toHaveCount(8);
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  await cards(panel).nth(0).click();
  await cards(panel).nth(1).click();
  await panel.getByRole('radio', { name: 'PNG' }).click();

  const folder = join(downloadsDir, 'Pluck', 'localhost');
  for (let round = 0; round < 2; round++) {
    await panel.locator('.footer-download').click();
    await expect(panel.getByRole('heading', { name: '2 images saved' })).toBeVisible();
    await expect(panel.locator('.done-notices')).toHaveCount(0);
    await panel.getByRole('button', { name: 'Back to gallery' }).click();
  }

  expect(readdirSync(folder).sort()).toEqual([
    'localhost-01-400x600 (1).png',
    'localhost-01-400x600.png',
    'localhost-02-600x400 (1).png',
    'localhost-02-600x400.png',
  ]);
  expect(readFileSync(join(folder, 'localhost-02-600x400.png'))).toEqual(
    fixture('transparent.png'),
  );
  expect((await inspect(panel, join(folder, 'localhost-01-400x600.png'))).size).toBe('400x600');
});

test('shows progress, and Cancel keeps what was already saved', async ({
  context,
  serviceWorker,
  extensionId,
  downloadsDir,
}) => {
  const { site, panel, errors } = await openPanel(
    { context, serviceWorker, extensionId },
    'slow-download.html',
  );
  await selectAll(panel, 'JPEG', 6);
  await panel.locator('.footer-download').click();

  await expect(panel.getByRole('heading', { name: 'Downloading' })).toBeVisible();
  await expect(panel.locator('.downloading-count')).toHaveText('2 of 6');
  await expect(panel.getByRole('progressbar')).toBeVisible();
  await expect(panel.locator('.downloading-bytes')).toHaveText(/^\d+(\.\d)? \/ \d+(\.\d)? [KM]B$/);
  await expect(panel.locator('.downloading-status')).toContainText('Saving originals');
  await expect(panel.locator('.row')).toHaveCount(6);
  await expect(panel.locator('.row-saved')).toHaveCount(2);
  // Four at a time: all remaining files are in flight.
  await expect(panel.locator('.row-percent')).toHaveCount(4);

  // A change of tab or page leaves the download screens alone.
  await site.reload();
  await expect(panel.getByRole('heading', { name: 'Downloading' })).toBeVisible();

  await panel.getByRole('button', { name: 'Cancel' }).click();
  await expect(panel.getByRole('heading', { name: '2 of 6 images saved' })).toBeVisible();
  await site.waitForTimeout(4500);
  expect(readdirSync(join(downloadsDir, 'Pluck', 'localhost'))).toHaveLength(2);

  // Back in the gallery, the reloaded page is scanned again.
  await panel.getByRole('button', { name: 'Back to gallery' }).click();
  await expect(panel.locator('.footer-count')).toHaveText('0 selected · 0 KB');
  await expect(cards(panel)).toHaveCount(6);
  expect(errors).toEqual([]);
});

test('returns to the gallery when cancelled before anything is saved', async ({
  context,
  serviceWorker,
  extensionId,
  downloadsDir,
}) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'slow-download.html');
  await expect(cards(panel)).toHaveCount(6);
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  await cards(panel).nth(2).click();
  await panel.locator('.footer-download').click();
  await panel.getByRole('button', { name: 'Cancel' }).click();

  await expect(panel.locator('.footer-count')).toContainText('1 selected');
  expect(existsSync(join(downloadsDir, 'Pluck'))).toBe(false);
});
