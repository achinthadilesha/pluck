import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import manifest from '../../src/manifest';

// defineManifest may return an object, a promise or a function; ours is a plain object.
const m = manifest as Exclude<typeof manifest, Promise<unknown> | ((...args: never[]) => unknown)>;

describe('manifest', () => {
  it('requests exactly the permissions in HANDOFF §3', () => {
    expect(m.permissions).toEqual([
      'sidePanel',
      'activeTab',
      'scripting',
      'downloads',
      'contextMenus',
      'storage',
      'offscreen',
    ]);
    expect(m.host_permissions).toEqual(['<all_urls>']);
  });

  it('declares the commands in HANDOFF §7', () => {
    expect(m.commands?.['_execute_action']?.suggested_key?.default).toBe('Alt+Shift+P');
    expect(m.commands?.['download-all']?.suggested_key?.default).toBe('Alt+Shift+D');
  });

  it('opens the side panel, not a popup, and puts options in a tab', () => {
    expect(m.action).not.toHaveProperty('default_popup');
    expect(m.side_panel?.default_path).toBe('src/sidepanel/sidepanel.html');
    expect(m.options_ui?.open_in_tab).toBe(true);
  });

  it('points only at files that exist', () => {
    const paths = [
      m.background && 'service_worker' in m.background ? m.background.service_worker : undefined,
      m.side_panel?.default_path,
      m.options_ui?.page,
      'src/offscreen/offscreen.html',
      ...(m.content_scripts ?? []).flatMap((script) => script.js ?? []),
      ...Object.values(m.icons ?? {}),
    ];
    for (const path of paths) {
      expect(path && existsSync(path), `missing: ${path}`).toBe(true);
    }
  });

  it('fits the Chrome Web Store description limit', () => {
    expect(m.description?.length).toBeLessThanOrEqual(132);
  });
});
