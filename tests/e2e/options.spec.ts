import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserContext, Page, Worker } from '@playwright/test';
import { expect, test } from './extension';
import { dimensions, overlayNodes } from './overlay';
import { SITE, cards, minimum, openPanel, storeSettings } from './panel';

async function openOptions(context: BrowserContext, extensionId: string) {
  const options = await context.newPage();
  await options.setViewportSize({ width: 1280, height: 900 });
  await options.goto(`chrome-extension://${extensionId}/src/options/options.html`);
  await expect(options.getByRole('heading', { name: 'Pluck settings' })).toBeVisible();
  await expect(options.getByRole('checkbox').first()).toBeVisible();
  return options;
}

const stored = (worker: Worker) =>
  worker.evaluate(async () => (await chrome.storage.sync.get('settings'))['settings']);
const toggle = (page: Page, name: RegExp) => page.getByRole('checkbox', { name });

/** True while the right-click menu exists: updating a missing item fails. */
const hasMenu = (worker: Worker) =>
  worker.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        chrome.contextMenus.update('pluck', {}, () => resolve(!chrome.runtime.lastError));
      }),
  );

test('saves every setting automatically and shows it again', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const options = await openOptions(context, extensionId);
  const errors: string[] = [];
  options.on('pageerror', (error) => errors.push(error.message));

  await expect(options.getByText('Version 1.0.0')).toBeVisible();
  await toggle(options, /^Always get the original/).uncheck();
  await toggle(options, /^Include CSS background/).uncheck();
  await toggle(options, /^Include icons and SVGs/).check();
  await options.getByRole('combobox', { name: 'Hide images smaller than' }).selectOption('100');
  await options.getByRole('radio', { name: 'PDF' }).click();
  await options.getByRole('slider', { name: /JPEG quality/ }).fill('75');
  await options.getByRole('combobox', { name: 'PDF page size' }).selectOption('letter');
  await options.getByRole('textbox', { name: 'File name pattern' }).fill('{alt}-{index}');
  await options.getByRole('textbox', { name: 'File name pattern' }).blur();
  await options.getByRole('textbox', { name: 'Save into' }).fill('Downloads/Pictures/{site}/');
  await options.getByRole('textbox', { name: 'Save into' }).blur();
  await expect(options.getByRole('textbox', { name: 'Save into' })).toHaveValue(
    'Downloads/Pictures/{site}',
  );
  await options.getByRole('combobox', { name: /^Bundle into a \.zip/ }).selectOption('10');
  await toggle(options, /^Show download button/).uncheck();
  await toggle(options, /right-click menu/).uncheck();

  await expect
    .poll(() => stored(serviceWorker))
    .toMatchObject({
      alwaysOriginal: false,
      includeCssBackgrounds: false,
      includeIconsSvg: true,
      minSize: 100,
      defaultFormat: 'PDF',
      jpegQuality: 75,
      pdf: { pageSize: 'letter', combine: 'one', margin: 'none' },
      filenamePattern: '{alt}-{index}',
      folderPattern: 'Pictures/{site}',
      zipThreshold: 10,
      hoverButton: false,
      contextMenu: false,
    });

  await options.reload();
  await expect(options.getByRole('radio', { name: 'PDF' })).toHaveAttribute('aria-checked', 'true');
  await expect(toggle(options, /^Include icons and SVGs/)).toBeChecked();
  await expect(options.getByRole('textbox', { name: 'File name pattern' })).toHaveValue(
    '{alt}-{index}',
  );
  expect(errors).toEqual([]);
});

test('changes apply at once to an open panel', async ({ context, serviceWorker, extensionId }) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'resolvers.html');
  await expect(cards(panel)).toHaveCount(16);
  const options = await openOptions(context, extensionId);

  await options.getByRole('combobox', { name: 'Hide images smaller than' }).selectOption('500');
  await expect(minimum(panel)).toHaveValue('500');
  await options.getByRole('combobox', { name: 'Hide images smaller than' }).selectOption('100');
  await expect(minimum(panel)).toHaveValue('100');

  await options.getByRole('radio', { name: 'PNG' }).click();
  await expect(panel.getByRole('radio', { name: 'PNG' })).toHaveAttribute('aria-checked', 'true');

  // One of the 16 is a CSS background.
  await toggle(options, /^Include CSS background/).uncheck();
  await expect(cards(panel)).toHaveCount(15);
  await toggle(options, /^Include CSS background/).check();
  await expect(cards(panel)).toHaveCount(16);

  // Without "original resolution" the page is rescanned and nothing is upgraded.
  await toggle(options, /^Always get the original/).uncheck();
  await expect(panel.getByText('0upgraded to HD')).toBeVisible();
  await toggle(options, /^Always get the original/).check();
  await expect(panel.getByText('9upgraded to HD')).toBeVisible();
});

test('switches the hover button and the right-click menu off and on live', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto(`${SITE}/hover.html`);
  await page.locator('body[data-ready]').waitFor();
  const options = await openOptions(context, extensionId);
  await expect.poll(() => hasMenu(serviceWorker)).toBe(true);

  const hover = async () => {
    await page.bringToFront();
    await page.mouse.move(990, 790);
    await page.mouse.move(300, 200);
    await page.mouse.move(305, 205);
  };

  await toggle(options, /^Show download button/).uncheck();
  await toggle(options, /right-click menu/).uncheck();
  await expect.poll(() => hasMenu(serviceWorker)).toBe(false);
  await hover();
  await page.waitForTimeout(700);
  expect(await overlayNodes(page)).toEqual([]);

  await options.bringToFront();
  await toggle(options, /^Show download button/).check();
  await toggle(options, /right-click menu/).check();
  await expect.poll(() => hasMenu(serviceWorker)).toBe(true);
  await page.waitForTimeout(700);
  await hover();
  await expect.poll(() => dimensions(page)).toBe('1600 × 1067');
});

test('lists the assigned shortcuts and opens Chrome’s page to change them', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  void serviceWorker;
  const options = await openOptions(context, extensionId);

  const keys = options.locator('kbd');
  await expect(keys).toHaveCount(2);
  // Chrome decides which suggested keys it assigns (some OS-level combinations are refused,
  // e.g. Alt+Shift on Windows), so compare with what it reports instead of fixed keys.
  const assigned = await options.evaluate(async () =>
    (await chrome.commands.getAll()).map((command) => command.shortcut ?? ''),
  );
  expect(assigned).toHaveLength(2);
  for (const [index, shortcut] of assigned.entries()) {
    // Written with symbols on macOS, with names elsewhere.
    const key = index === 0 ? /P/ : /D/;
    await expect(keys.nth(index)).toHaveText(shortcut ? key : 'Not set');
  }

  await options.evaluate(() => {
    chrome.tabs.create = (async ({ url }: { url: string }) =>
      void (document.body.dataset['opened'] = url)) as unknown as typeof chrome.tabs.create;
  });
  await options.getByRole('button', { name: 'Change shortcuts' }).click();
  await expect(options.locator('body')).toHaveAttribute(
    'data-opened',
    'chrome://extensions/shortcuts',
  );
});

test('Alt+Shift+D downloads everything visible in the default format', async ({
  context,
  serviceWorker,
  extensionId,
  downloadsDir,
}) => {
  await storeSettings(serviceWorker, { defaultFormat: 'PNG', minSize: 1000 });
  const { panel, site } = await openPanel({ context, serviceWorker, extensionId }, 'pdf.html');
  await expect(minimum(panel)).toHaveValue('1000');
  const visible = await cards(panel).count();
  expect(visible).toBeGreaterThan(1);
  // The format shown in the panel is not the one the shortcut uses.
  await panel.getByRole('radio', { name: 'JPEG' }).click();

  // Send the command Chrome would send for the key press.
  await serviceWorker.evaluate(async (url) => {
    const tab = (await chrome.tabs.query({})).find((candidate) => candidate.url === url);
    const command = chrome.commands.onCommand as unknown as {
      dispatch: (name: string, tab: unknown) => void;
    };
    command.dispatch('download-all', tab);
  }, site.url());

  await expect(panel.getByRole('heading', { name: `${visible} images saved` })).toBeVisible();
  const files = readdirSync(join(downloadsDir, 'Pluck', 'localhost'));
  expect(files).toHaveLength(visible);
  expect(files.every((name) => name.endsWith('.png'))).toBe(true);
});
