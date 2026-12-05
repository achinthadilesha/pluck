import type { BrowserContext, Page, Worker } from '@playwright/test';
import { expect } from './extension';

export const SITE = 'http://localhost:4173';

interface OpenPanel {
  context: BrowserContext;
  serviceWorker: Worker;
  extensionId: string;
}

/** Opens a fixture page, then the side panel pointed at it, as a tab of its own. */
export async function openPanel(
  { context, serviceWorker, extensionId }: OpenPanel,
  fixture: string,
  { waitForScan = true } = {},
) {
  const url = `${SITE}/${fixture}`;
  const site = await context.newPage();
  await site.goto(url);
  await site.locator('body[data-ready]').waitFor();
  const tabId = await serviceWorker.evaluate(
    async (target) => (await chrome.tabs.query({})).find((tab) => tab.url === target)?.id,
    url,
  );
  const panel = await context.newPage();
  const errors: string[] = [];
  panel.on('pageerror', (error) => errors.push(error.message));
  await panel.setViewportSize({ width: 400, height: 860 });
  await panel.goto(`chrome-extension://${extensionId}/src/sidepanel/sidepanel.html?tabId=${tabId}`);
  if (waitForScan) await expect(panel.locator('main[aria-busy="false"]')).toBeVisible();
  return { site, panel, errors };
}

export const cards = (panel: Page) => panel.getByRole('button', { name: /^Select \d/ });

/** Card names without the verb: "1600 × 1067 JPG, upgraded to HD". */
export const labels = async (panel: Page) =>
  (await cards(panel).evaluateAll((all) => all.map((c) => c.getAttribute('aria-label') ?? ''))).map(
    // The file size, when known, follows the type: "1600 × 1067 JPG · 83 KB, upgraded to HD".
    (label) => label.replace('Select ', '').replace(/ · [\d.,]+ [KMG]?B/, ''),
  );

export const minimum = (panel: Page) => panel.getByRole('combobox', { name: 'Minimum size' });

/** Writes settings as the options page would. Omitted ones keep their defaults. */
export const storeSettings = (worker: Worker, settings: Record<string, unknown>) =>
  worker.evaluate((value) => chrome.storage.sync.set({ settings: value }), settings);
