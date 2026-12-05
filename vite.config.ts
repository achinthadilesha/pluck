import { crx } from '@crxjs/vite-plugin';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import manifest from './src/manifest.ts';

interface CrxManifest {
  web_accessible_resources?: unknown;
}

/**
 * The scanner is injected with chrome.scripting, which needs no web-accessible resources.
 * CRXJS lists it anyway, which would let any website detect Pluck, so the list is removed.
 */
function noWebAccessibleResources(): Plugin & {
  renderCrxManifest: (manifest: CrxManifest) => CrxManifest;
} {
  return {
    name: 'pluck:no-web-accessible-resources',
    // The dev server needs them for hot reload.
    apply: 'build',
    enforce: 'post',
    renderCrxManifest(built) {
      delete built.web_accessible_resources;
      return built;
    },
  };
}

export default defineConfig({
  plugins: [preact(), crx({ manifest }), noWebAccessibleResources()],
  build: {
    target: 'chrome116',
    // Extension pages load local modules only; the polyfill would add a needless fetch().
    modulePreload: { polyfill: false },
    // Opened by the service worker, so the manifest does not name it.
    rollupOptions: { input: { offscreen: 'src/offscreen/offscreen.html' } },
  },
  server: {
    port: 5173,
    strictPort: true,
    // The unpacked dev build loads modules from this server.
    cors: { origin: [/^chrome-extension:\/\//] },
  },
});
