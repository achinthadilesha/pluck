import { expect, test } from './extension';
import { cards, labels, minimum, openPanel } from './panel';

const HD = ', upgraded to HD';

test('shows the largest srcset candidate with an HD badge', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'resolvers.html');

  const card = panel.getByRole('button', {
    name: /^Select 1600 × 1067 JPG( · [\d.,]+ [KMG]?B)?, upgraded to HD$/,
  });
  await expect(card).toBeVisible();
  await expect(card.getByText('HD ↑')).toBeVisible();
  await expect(card.locator('img')).toHaveAttribute('src', /images\/jpg-1\.jpg$/);
});

test('upgrades through every step of the chain and keeps the rest as shown', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { panel, errors } = await openPanel(
    { context, serviceWorker, extensionId },
    'resolvers.html',
  );
  await minimum(panel).selectOption('0');

  const expected = [
    `1600 × 1067 JPG${HD}`, // srcset
    `1920 × 1080 WebP${HD}`, // <picture> source
    `1200 × 800 PNG${HD}`, // wrapping link
    `1200 × 1800 JPG${HD}`, // zoom attribute
    `900 × 600 WebP${HD}`, // lazy data-src
    `800 × 800 PNG${HD}`, // lazy data-original
    `1024 × 768 JPG${HD}`, // WordPress rule
    '640 × 427 JPG', // missing candidate
    '480 × 320 PNG', // smaller candidate
    '1300 × 700 JPG', // link to a web page
    `1500 × 1000 JPG${HD}`, // other origin
    `1400 × 933 WebP${HD}`, // linked CSS background
    '520 × 360 PNG', // canvas
    '720 × 480 PNG', // video poster
    '500 × 400 JPG', // shared link, first picture
    '700 × 466 JPG', // shared link, second picture
  ];
  await expect(cards(panel)).toHaveCount(expected.length);
  expect((await labels(panel)).sort()).toEqual([...expected].sort());
  await expect(panel.getByText('9upgraded to HD')).toBeVisible();
  await expect(panel.getByText('Duplicates hidden · 1')).toBeVisible();
  expect(errors).toEqual([]);
});

test('adds images that appear after the scan, without rescanning', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { site, panel, errors } = await openPanel(
    { context, serviceWorker, extensionId },
    'lazy.html',
  );
  await expect(cards(panel)).toHaveCount(2);
  // A selection survives streaming: nothing is rescanned.
  await panel.getByRole('button', { name: 'Select 1600 × 1067 JPG' }).click();

  const change = (name: string) =>
    site.evaluate((key) => {
      (0, eval)(`changes.${key}()`);
    }, name);

  await change('append');
  await expect(cards(panel)).toHaveCount(3);
  await change('swap');
  await expect(cards(panel)).toHaveCount(4);
  await change('restyle');
  await expect(cards(panel)).toHaveCount(5);
  await change('shadow');
  await expect(cards(panel)).toHaveCount(6);
  await site.mouse.wheel(0, 600);
  await expect(cards(panel)).toHaveCount(7);

  // The lazy image loading its file is the same picture, not a duplicate.
  await change('reveal');
  await site.waitForTimeout(1000);
  await expect(cards(panel)).toHaveCount(7);
  await expect(panel.getByText('Duplicates hidden · 0')).toBeVisible();
  await expect(panel.locator('.footer-count')).toContainText('1 selected');
  expect(errors).toEqual([]);
});

test('does not inflate the duplicate count when a page re-renders', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { site, panel } = await openPanel({ context, serviceWorker, extensionId }, 'lazy.html');
  await expect(cards(panel)).toHaveCount(2);

  for (let render = 0; render < 5; render++) {
    await site.evaluate(() => {
      document
        .querySelector('#first')
        ?.replaceWith(Object.assign(new Image(), { id: 'first', src: 'images/jpg-1.jpg' }));
    });
    // Longer than the watcher's batching, so every render is seen.
    await site.waitForTimeout(450);
  }

  await expect(cards(panel)).toHaveCount(2);
  await expect(panel.getByText('Duplicates hidden · 0')).toBeVisible();
});

test('shows the Scanning screen while cards replace the placeholders', async ({
  context,
  serviceWorker,
  extensionId,
}) => {
  const { panel } = await openPanel({ context, serviceWorker, extensionId }, 'scanning.html', {
    waitForScan: false,
  });

  await expect(panel.getByRole('heading', { name: 'Scanning page…' })).toBeVisible();
  await expect(panel.getByText('Found 2 images so far.')).toBeVisible();
  await expect(panel.locator('.scan-grid .card')).toHaveCount(2);
  await expect(panel.locator('.skeleton')).toHaveCount(4);
  await expect(panel.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '66');
  await expect(panel.getByText('Checking srcset, links & CSS backgrounds')).toBeVisible();
  await expect(panel.getByText(/Tip: scroll the page/)).toBeVisible();
  // Nothing can be selected or downloaded yet.
  await expect(panel.getByRole('button')).toHaveCount(0);

  await expect(cards(panel)).toHaveCount(3);
  await expect(panel.getByRole('heading', { name: 'Scanning page…' })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Rescan page' })).toBeVisible();
});
