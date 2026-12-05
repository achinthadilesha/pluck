import { signal } from '@preact/signals';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, watchSettings } from '../shared/settings.ts';
import type { Settings } from '../shared/settings.ts';

/** Several changes in quick succession (a slider, typing) are written once. */
const WRITE_DELAY_MS = 300;

export const settings = signal<Settings>({ ...DEFAULT_SETTINGS });
export const loaded = signal(false);

let unsaved: Partial<Settings> = {};
let timer: ReturnType<typeof setTimeout> | undefined;

export function flush(): void {
  clearTimeout(timer);
  if (Object.keys(unsaved).length === 0) return;
  const patch = unsaved;
  unsaved = {};
  void saveSettings(patch);
}

/** Shows the change at once and saves it automatically. */
export function change(patch: Partial<Settings>): void {
  settings.value = { ...settings.peek(), ...patch };
  unsaved = { ...unsaved, ...patch };
  clearTimeout(timer);
  timer = setTimeout(flush, WRITE_DELAY_MS);
}

export function initOptions(): () => void {
  const apply = (next: Settings) => {
    // A change still waiting to be written is newer than what was stored.
    settings.value = { ...next, ...unsaved };
    loaded.value = true;
  };
  void loadSettings().then(apply);
  const unwatch = watchSettings(apply);
  window.addEventListener('pagehide', flush);
  return () => {
    unwatch();
    window.removeEventListener('pagehide', flush);
  };
}
