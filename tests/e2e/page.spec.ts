import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserContext, Page, Worker } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { expect, test } from './extension';
import { clickOverlay, dimensions, overlayBox, overlayNodes } from './overlay';
import { SITE, cards, openPanel } from './panel';

const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/images/${name}`, import.meta.url));

const saved = (downloads: string) => {
  const folder = join(downloads, 'Pluck', 'localhost');
  return existsSync(folder)
    ? readdirSync(folder)
        .filter((name) => !name.endsWith('.crdownload'))
        .sort()
    : [];
};

/** Opens a fixture page on its own: the side panel is never involved. */
async function openPage(context: BrowserContext, name: string) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto(`${SITE}/${name}`);
  await page.locator('body[data-ready]').waitFor();
  return page;
}

async function hover(page: Page, selector: string) {
  await page.locator(selector).scrollIntoViewIfNeeded();
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // The page script needs a moment to be listening on a fresh page.
  await page.mouse.move(box.x + box.width / 2 + 2, box.y + box.height / 2 + 2);
  return box;
}

/** Where everything on the page is, leaving out the overlay itself. */
const layout = (page: Page) =>
  page.evaluate(() => ({
    scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    boxes: [...document.querySelectorAll('body, body *')].map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [element.tagName, x, y, width, height];
    }),
  }));

test('hover shows the resolved size and saves a PDF with the panel closed', async ({
  context,
  serviceWorker,
  downloadsDir,
}) => {
  void serviceWorker;
  const page = await openPage(context, 'hover.html');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const before = await layout(page);

  const image = await hover(page, '#large');
  await expect.poll(() => dimensions(page)).toBe('1600 × 1067');

  const nodes = await overlayNodes(page);
  const pill = nodes.find((node) => node.className === 'pill');
  const badge = nodes.find((node) => node.className === 'badge');
  expect(badge?.text).toBe('HD ↑ original available');
  expect(nodes.filter((node) => node.className === 'format').map((node) => node.text)).toEqual([
    'PNG',
    'JPEG',
    'PDF',
  ]);

  // Inside the top right corner of the image, at the size the design gives it.
  const pillBox = await overlayBox(page, pill?.nodeId ?? 0);
  expect(pillBox.height).toBe(40);
  expect(Math.round(pillBox.x + pillBox.width)).toBe(Math.round(image.x + image.width - 12));
  expect(Math.round(pillBox.y)).toBe(Math.round(image.y + 12));
  expect(await layout(page)).toEqual(before);

  await clickOverlay(page, 'Download as PDF');
  await expect.poll(() => dimensions(page)).toBe('Saved ✓');
  expect(saved(downloadsDir)).toEqual(['localhost-01-1600x1067.pdf']);
  const pdf = await PDFDocument.load(
    readFileSync(join(downloadsDir, 'Pluck', 'localhost', 'localhost-01-1600x1067.pdf')),
  );
  expect(pdf.getPages().map((p) => p.getSize())).toEqual([{ width: 1200, height: 800.25 }]);

  // Leaving the image removes the overlay again.
  await page.mouse.move(990, 790);
  await expect.poll(() => overlayNodes(page)).toEqual([]);
  expect(await layout(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test('hover saves each format and the original, and skips small images', async ({
  context,
  serviceWorker,
  downloadsDir,
}) => {
  void serviceWorker;
  const page = await openPage(context, 'hover.html');

  await hover(page, '#small');
  await page.waitForTimeout(700);
  expect(await overlayNodes(page)).toEqual([]);

  // Found even though another element covers it.
  await hover(page, '#cover');
  await expect.poll(() => dimensions(page)).toBe('400 × 600');
  await clickOverlay(page, 'Download original');
  await expect.poll(() => dimensions(page)).toBe('Saved ✓');
  await expect.poll(() => dimensions(page)).toBe('400 × 600');
  await clickOverlay(page, 'Download as PNG');
  await expect.poll(() => dimensions(page)).toBe('Saved ✓');

  expect(saved(downloadsDir)).toEqual(['localhost-01-400x600.jpg', 'localhost-01-400x600.png']);
  const original = readFileSync(
    join(downloadsDir, 'Pluck', 'localhost', 'localhost-01-400x600.jpg'),
  );
  expect(original.includes('GPSSECRET')).toBe(false);
  expect(original.length).toBeLessThan(fixture('exif.jpg').length);
});

test('page scripts cannot press the hover buttons', async ({
  context,
  serviceWorker,
  downloadsDir,
}) => {
  void serviceWorker;
  const page = await openPage(context, 'hover.html');
  await hover(page, '#large');
  await expect.poll(() => dimensions(page)).toBe('1600 × 1067');

  expect(await page.evaluate(() => document.querySelector('pluck-overlay')?.shadowRoot)).toBeNull();
  expect(saved(downloadsDir)).toEqual([]);
});

/** Sends the menu click Chrome would send; the real menu cannot be driven from a test. */
async function chooseMenuItem(worker: Worker, page: Page, menuItemId: string, selector: string) {
  await page.locator(selector).click({ button: 'right' });
  const srcUrl = await page.locator(selector).evaluate((node: HTMLImageElement) => node.currentSrc);
  await worker.evaluate(
    async ([id, src, url]) => {
      const tab = (await chrome.tabs.query({})).find((candidate) => candidate.url === url);
      const clicked = chrome.contextMenus.onClicked as unknown as {
        dispatch: (info: object, tab: unknown) => void;
      };
      clicked.dispatch({ menuItemId: id, srcUrl: src, frameId: 0, editable: false }, tab);
    },
    [menuItemId, srcUrl, page.url()] as const,
  );
}

test('the right-click menu saves the best version', async ({
  context,
  serviceWorker,
  downloadsDir,
}) => {
  const page = await openPage(context, 'hover.html');

  await chooseMenuItem(serviceWorker, page, 'pluck-JPEG', '#large');
  await expect.poll(() => saved(downloadsDir)).toEqual(['localhost-01-1600x1067.jpg']);
  expect(
    readFileSync(join(downloadsDir, 'Pluck', 'localhost', 'localhost-01-1600x1067.jpg')),
  ).toEqual(fixture('jpg-1.jpg'));
});

test('"Open in Pluck panel" shows that image’s detail', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const page = await openPage(context, 'hover.html');
  await chooseMenuItem(serviceWorker, page, 'pluck-open', '#small');

  const tabId = await serviceWorker.evaluate(
    async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url)?.id,
    page.url(),
  );
  const panel = await context.newPage();
  await panel.goto(`chrome-extension://${extensionId}/src/sidepanel/sidepanel.html?tabId=${tabId}`);

  // Smaller than the minimum size, yet shown because it was asked for.
  await expect(panel.getByText('320 × 240').first()).toBeVisible();
  await expect(panel.getByRole('heading', { name: /^Image \d+ of \d+$/ })).toBeVisible();
});

test('the detail screen compares, steps through images and downloads one', async ({
  context,
  serviceWorker,
  extensionId,
  downloadsDir,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const { panel, errors } = await openPanel(
    { context, serviceWorker, extensionId },
    'resolvers.html',
  );
  await expect(cards(panel)).toHaveCount(16);
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  await panel.getByRole('button', { name: 'Preview image' }).first().click();

  await expect(panel.getByRole('heading', { name: 'Image 1 of 16' })).toBeVisible();
  await expect(panel.getByText('Shown on page')).toBeVisible();
  await expect(panel.locator('.shown-size')).toHaveText('160 × 110');
  await expect(panel.locator('.download-size')).toHaveText('1600 × 1067');
  await expect(panel.locator('.comparison-summary')).toHaveText(
    '97× more pixels · original found via srcset',
  );
  await expect(panel.locator('.facts')).toContainText('JPG');
  await expect(panel.locator('.fact-url')).toHaveText('localhost:4173/images/jpg-1.jpg');
  await expect(panel.getByRole('button', { name: 'Previous image' })).toBeDisabled();

  await panel.getByRole('button', { name: 'Copy image URL' }).click();
  await expect(panel.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await panel.evaluate(() => navigator.clipboard.readText())).toBe(
    `${SITE}/images/jpg-1.jpg`,
  );
  await panel.getByRole('button', { name: 'Copy image', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Copied', exact: true }).last()).toBeVisible();

  await panel.getByRole('button', { name: 'Zoom 100%' }).click();
  await expect(panel.getByRole('region', { name: 'Image at full size' })).toBeVisible();
  await panel.getByRole('button', { name: 'Fit' }).click();

  await panel.getByRole('button', { name: 'Next image' }).click();
  await expect(panel.getByRole('heading', { name: 'Image 2 of 16' })).toBeVisible();
  await expect(panel.locator('.download-size')).toHaveText('1920 × 1080');

  await panel.getByRole('radio', { name: 'PNG' }).click();
  await panel.getByRole('button', { name: 'Download this image as PNG' }).click();
  await expect(panel.getByRole('heading', { name: '1 image saved' })).toBeVisible();
  expect(saved(downloadsDir)).toEqual(['localhost-01-1920x1080.png']);

  await panel.getByRole('button', { name: 'Back to gallery' }).click();
  await expect(cards(panel)).toHaveCount(16);
  expect(errors).toEqual([]);
});

test('outlines selected images on the page without moving anything', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { site, panel } = await openPanel({ context, serviceWorker, extensionId }, 'hover.html');
  await expect(cards(panel)).toHaveCount(3);
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  const before = await layout(site);
  const outline = (selector: string) =>
    site.locator(selector).evaluate((node) => {
      const style = getComputedStyle(node);
      return `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} ${style.outlineOffset}`;
    });
  const accent = 'solid 3px rgb(251, 146, 60)';

  await cards(panel).nth(0).click();
  await expect.poll(() => outline('#large')).toBe(`${accent} 2px`);
  // Inside a parent that clips, the outline is drawn inward.
  await cards(panel).nth(2).click();
  await expect.poll(() => outline('#covered')).toBe(`${accent} -3px`);
  expect(await layout(site)).toEqual(before);

  await cards(panel).nth(0).click();
  await expect.poll(() => outline('#large')).toMatch(/^none/);

  await panel.close();
  await expect.poll(() => outline('#covered')).toMatch(/^none/);
  expect(await site.locator('#covered').getAttribute('style')).toBe('');
});
