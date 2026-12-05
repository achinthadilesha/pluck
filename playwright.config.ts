import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.ts',
  // Each test launches its own browser profile with the unpacked extension.
  workers: 1,
  forbidOnly: !!process.env['CI'],
  reporter: [['list']],
  webServer: {
    command: 'node tests/e2e/server.mjs',
    url: 'http://127.0.0.1:4173/gallery.html',
    reuseExistingServer: false,
  },
});
