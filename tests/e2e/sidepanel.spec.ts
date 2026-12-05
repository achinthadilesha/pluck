import { expect, test } from './extension';

const panelPath = 'src/sidepanel/sidepanel.html';

test('side panel shows the header from the design', async ({ context, extensionId }) => {
  const page = await context.newPage();
  const requests: string[] = [];
  const errors: string[] = [];
  context.on('request', (request) => requests.push(request.url()));
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.setViewportSize({ width: 400, height: 860 });
  await page.goto(`chrome-extension://${extensionId}/${panelPath}`);

  const title = page.getByRole('heading', { name: 'Pluck' });
  await expect(title).toBeVisible();
  await expect(title).toHaveCSS('font-size', '19px');
  await expect(title).toHaveCSS('font-weight', '700');
  await expect(page.locator('header')).toHaveCSS('height', '56px');
  // 56px of content plus the 1px divider, as in the mockup.
  expect((await page.locator('header').boundingBox())?.height).toBe(57);
  await expect(page.locator('header')).toHaveCSS('border-bottom-color', 'rgb(235, 237, 240)');

  for (const name of ['Rescan page', 'Settings']) {
    const button = page.getByRole('button', { name });
    await expect(button).toHaveCSS('width', '40px');
    await expect(button).toHaveCSS('height', '40px');
  }

  // Both families are loaded from the extension package.
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  expect(fonts.map((family) => family.replaceAll('"', ''))).toContain('Space Grotesk');
  expect(
    await page.evaluate(() => document.fonts.load('600 13px Inter').then((f) => f.length)),
  ).toBe(1);

  expect(requests.filter((url) => !url.startsWith(`chrome-extension://${extensionId}/`))).toEqual(
    [],
  );
  expect(errors).toEqual([]);
});

test('header does not overflow at the narrowest panel width', async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto(`chrome-extension://${extensionId}/${panelPath}`);

  await expect(page.getByRole('button', { name: 'Settings' })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('keyboard focus shows a visible ring', async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/${panelPath}`);
  await expect(page.getByRole('button', { name: 'Rescan page' })).toBeVisible();

  await page.keyboard.press('Tab');

  const rescan = page.getByRole('button', { name: 'Rescan page' });
  await expect(rescan).toBeFocused();
  await expect(rescan).not.toHaveCSS('box-shadow', 'none');
});

test('Settings button opens the options page in a tab', async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/${panelPath}`);

  const [options] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('button', { name: 'Settings' }).click(),
  ]);

  await expect(options).toHaveURL(`chrome-extension://${extensionId}/src/options/options.html`);
  await expect(options.getByRole('heading', { name: 'Pluck settings' })).toBeVisible();
});

test('toolbar icon is wired to the side panel and commands are registered', async ({
  serviceWorker,
}) => {
  await expect
    .poll(() =>
      serviceWorker.evaluate(async () => {
        const behavior = await chrome.sidePanel.getPanelBehavior();
        return behavior.openPanelOnActionClick;
      }),
    )
    .toBe(true);

  const commands = await serviceWorker.evaluate(async () => {
    const all = await chrome.commands.getAll();
    return all.map((command) => command.name);
  });
  expect(commands).toEqual(expect.arrayContaining(['_execute_action', 'download-all']));
});
