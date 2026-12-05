import { defineManifest } from '@crxjs/vite-plugin';
import pkg from '../package.json' with { type: 'json' };

const icons = {
  16: 'assets/icons/icon-16.png',
  32: 'assets/icons/icon-32.png',
  48: 'assets/icons/icon-48.png',
  128: 'assets/icons/icon-128.png',
};

export default defineManifest({
  manifest_version: 3,
  name: 'Pluck — Hi-Res Image Downloader',
  short_name: 'Pluck',
  version: pkg.version,
  description:
    'Download every image on a page at its original, full resolution. Save as PNG, JPEG or PDF, one by one or all at once.',
  // chrome.sidePanel needs 114; runtime.getContexts (offscreen document, M5) needs 116.
  minimum_chrome_version: '116',
  permissions: [
    'sidePanel',
    'activeTab',
    'scripting',
    'downloads',
    'contextMenus',
    'storage',
    'offscreen',
  ],
  host_permissions: ['<all_urls>'],
  icons,
  action: { default_title: 'Pluck', default_icon: icons },
  background: { service_worker: 'src/background/service-worker.ts', type: 'module' },
  side_panel: { default_path: 'src/sidepanel/sidepanel.html' },
  // The hover button and right-click support. The .iife name keeps it a single classic
  // script, so no extension file has to be made visible to websites.
  content_scripts: [
    { matches: ['<all_urls>'], js: ['src/content/overlay.iife.ts'], run_at: 'document_idle' },
  ],
  options_ui: { page: 'src/options/options.html', open_in_tab: true },
  commands: {
    _execute_action: {
      suggested_key: { default: 'Alt+Shift+P' },
      description: 'Open Pluck panel',
    },
    'download-all': {
      suggested_key: { default: 'Alt+Shift+D' },
      description: 'Download all visible in default format',
    },
  },
});
