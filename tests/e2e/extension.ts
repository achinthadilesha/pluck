import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, chromium } from '@playwright/test';
import type { BrowserContext, Worker } from '@playwright/test';

const extensionPath = fileURLToPath(new URL('../../dist', import.meta.url));

interface ExtensionFixtures {
  /** Temporary folder holding the browser profile and its downloads. */
  workDir: string;
  /** Where chrome.downloads writes during the test. */
  downloadsDir: string;
  context: BrowserContext;
  serviceWorker: Worker;
  extensionId: string;
}

/** Playwright test with the built extension (dist/) loaded in a fresh Chromium profile. */
export const test = base.extend<ExtensionFixtures>({
  // Playwright requires the first fixture argument to be a destructuring pattern.
  // eslint-disable-next-line no-empty-pattern
  workDir: async ({}, use) => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'pluck-e2e-')));
    await use(dir);
    rmSync(dir, { recursive: true, force: true });
  },
  downloadsDir: async ({ workDir }, use) => {
    const dir = join(workDir, 'downloads');
    mkdirSync(dir);
    await use(dir);
  },
  context: async ({ workDir, downloadsDir }, use) => {
    const profile = join(workDir, 'profile');
    mkdirSync(join(profile, 'Default'), { recursive: true });
    // Never the real Downloads folder.
    writeFileSync(
      join(profile, 'Default', 'Preferences'),
      JSON.stringify({
        download: { default_directory: downloadsDir, prompt_for_download: false },
      }),
    );
    const context = await chromium.launchPersistentContext(profile, {
      // The "chromium" channel runs extensions in headless mode; branded Chrome cannot sideload.
      channel: 'chromium',
      args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`],
    });
    // Playwright renames downloads by default; Chrome's own behaviour keeps folders and names.
    const page = context.pages()[0] ?? (await context.newPage());
    const session = await context.newCDPSession(page);
    await session.send('Browser.setDownloadBehavior', { behavior: 'default' });
    await use(context);
    await context.close();
  },
  serviceWorker: async ({ context }, use) => {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    await use(worker);
  },
  extensionId: async ({ serviceWorker }, use) => {
    await use(new URL(serviceWorker.url()).host);
  },
});

export { expect } from '@playwright/test';
