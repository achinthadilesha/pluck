import type { Page } from '@playwright/test';
import { expect, test } from './extension';
import { SITE, cards, labels, openPanel } from './panel';

const selectedCount = (panel: Page) => panel.locator('.card-selected').count();

/** Cards in the order shown, with whether each is selected. */
const state = (panel: Page) =>
  panel
    .locator('.card')
    .evaluateAll((all) => all.map((card) => card.classList.contains('card-selected')));

test('shows why a page cannot be scanned, and tries again on request', async ({
  context,
  extensionId,
}) => {
  const panel = await context.newPage();
  await panel.goto(`chrome-extension://${extensionId}/src/sidepanel/sidepanel.html`);

  await expect(panel.getByRole('heading', { name: 'Can’t scan this page' })).toBeVisible();
  await expect(panel.getByText('Chrome doesn’t let extensions read this page.')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Rescan page' })).toBeVisible();
});

test('says when a page has no images, and fills in once some appear', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { site, panel } = await openPanel({ context, serviceWorker, extensionId }, 'empty.html', {
    waitForScan: false,
  });
  await expect(panel.getByRole('heading', { name: 'No images found' })).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Rescan page' })).toHaveCount(2);

  await site.evaluate(() => {
    const image = new Image();
    image.src = 'images/jpg-1.jpg';
    document.body.append(image);
  });
  await expect(cards(panel)).toHaveCount(1);
  await expect(panel.getByRole('heading', { name: 'No images found' })).toHaveCount(0);
});

test('the gallery works from the keyboard', async ({ context, serviceWorker, extensionId }) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  const total = await cards(panel).count();

  // One tab stop for the whole grid; Tab then leaves it.
  const toggles = panel.locator('.card-toggle');
  await expect(panel.locator('.card-toggle[tabindex="0"]')).toHaveCount(1);
  await toggles.first().focus();
  await panel.keyboard.press('ArrowRight');
  await expect(toggles.nth(1)).toBeFocused();
  await expect(panel.locator('.card-toggle[tabindex="0"]')).toHaveCount(1);
  await panel.keyboard.press('ArrowLeft');
  await expect(toggles.first()).toBeFocused();
  await panel.keyboard.press('ArrowLeft');
  await expect(toggles.first()).toBeFocused();

  // 400 px wide: two columns, so Down moves two cards.
  await panel.keyboard.press('ArrowDown');
  await expect(toggles.nth(2)).toBeFocused();
  await panel.keyboard.press('ArrowUp');
  await expect(toggles.first()).toBeFocused();
  await panel.keyboard.press('End');
  await expect(toggles.nth(total - 1)).toBeFocused();
  await panel.keyboard.press('Home');
  await expect(toggles.first()).toBeFocused();

  // Space toggles; focus stays where it is.
  await panel.keyboard.press('Space');
  await panel.keyboard.press('ArrowRight');
  await panel.keyboard.press('ArrowRight');
  await panel.keyboard.press('Space');
  expect(await state(panel).then((cardsState) => cardsState.slice(0, 4))).toEqual([
    true,
    false,
    true,
    false,
  ]);
  await expect(panel.locator('.footer-count')).toContainText('2 selected');

  // Tab goes from the card to its preview button, then out of the grid.
  await panel.keyboard.press('Tab');
  await expect(panel.getByRole('button', { name: 'Preview image' }).nth(2)).toBeFocused();
  await panel.keyboard.press('Tab');
  await expect(panel.getByRole('button', { name: 'Export options' })).toBeFocused();
  await panel.keyboard.press('Tab');
  await expect(panel.getByRole('radio', { name: 'JPEG' })).toBeFocused();

  // Ctrl+A selects everything visible.
  await toggles.first().focus();
  await panel.keyboard.press('ControlOrMeta+a');
  expect(await selectedCount(panel)).toBe(total);
  await expect(panel.locator('.footer-count')).toContainText(`${total} selected`);
});

test('Shift-click selects a range', async ({ context, serviceWorker, extensionId }) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  const toggles = panel.locator('.card-toggle');

  await toggles.nth(1).click();
  await toggles.nth(5).click({ modifiers: ['Shift'] });
  expect((await state(panel)).slice(0, 8)).toEqual([
    false,
    true,
    true,
    true,
    true,
    true,
    false,
    false,
  ]);

  // A range backwards from the last plain click, adding to what is selected.
  await toggles.nth(9).click();
  await toggles.nth(7).click({ modifiers: ['Shift'] });
  expect((await state(panel)).slice(5, 11)).toEqual([true, false, true, true, true, false]);
});

test('returns to the card after looking at its detail', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  const names = await labels(panel);

  const preview = panel.getByRole('button', { name: 'Preview image' }).nth(4);
  await preview.focus();
  await panel.keyboard.press('Enter');
  await expect(panel.getByRole('button', { name: 'Back to gallery' })).toBeFocused();
  await panel.keyboard.press('Escape');

  await expect(panel.locator('.card-toggle').nth(4)).toBeFocused();
  expect(await labels(panel)).toEqual(names);
});

test('shows the first card of a 200-image page within three seconds', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.goto(`${SITE}/perf.html`);
  await page.locator('body[data-ready]').waitFor();
  const tabId = await serviceWorker.evaluate(
    async (url) => (await chrome.tabs.query({})).find((tab) => tab.url === url)?.id,
    page.url(),
  );

  const panel = await context.newPage();
  const start = Date.now();
  await panel.goto(`chrome-extension://${extensionId}/src/sidepanel/sidepanel.html?tabId=${tabId}`);
  await panel.locator('.card').first().waitFor();
  const firstCard = Date.now() - start;
  await expect(panel.locator('main[aria-busy="false"]')).toBeVisible({ timeout: 30_000 });
  const finished = Date.now() - start;
  console.log(`first card ${firstCard} ms, whole scan ${finished} ms`);

  expect(firstCard).toBeLessThan(3000);
  // Every image has a larger version to check, so all 200 are upgraded.
  await expect(panel.getByText('200upgraded to HD')).toBeVisible();
});

test('every screen gives buttons, fields and links an accessible name', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'gallery.html');
  // A control with a role but no name appears in the snapshot without quotes.
  const unnamed = async (page: Page) =>
    ((await page.locator('body').ariaSnapshot()).match(
      /^\s*- (button|link|checkbox|combobox|radio|slider|textbox|spinbutton)(?![^\n]*")[^\n]*$/gm,
    ) ?? []) as string[];

  expect(await unnamed(panel)).toEqual([]);
  await panel.getByRole('button', { name: 'Preview image' }).first().click();
  expect(await unnamed(panel)).toEqual([]);
  await panel.getByRole('button', { name: 'Back to gallery' }).click();
  await panel.getByRole('button', { name: 'Select all visible' }).click();
  await panel.getByRole('button', { name: 'Export options' }).click();
  expect(await unnamed(panel)).toEqual([]);

  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/src/options/options.html`);
  await expect(options.getByRole('checkbox').first()).toBeVisible();
  expect(await unnamed(options)).toEqual([]);
});
