import { computed, signal } from '@preact/signals';
import { exportOptions } from '../../shared/exportOptions.ts';
import type { ExportOverrides } from '../../shared/exportOptions.ts';
import { loadSettings, saveSettings, watchSettings } from '../../shared/settings.ts';
import type { Settings } from '../../shared/settings.ts';
import type { SaveFormat } from '../../shared/types.ts';
import { format, minSize } from './gallery.ts';
import { settings } from './store.ts';

export { settings };

let markLoaded: () => void = () => {};
/** Resolves once the stored settings have been read. */
export const settingsReady = new Promise<void>((resolve) => (markLoaded = resolve));
/** Changes made on the Export options screen, for as long as the panel is open. */
export const overrides = signal<ExportOverrides>({});
export const remember = signal(false);

export const currentOptions = computed(() =>
  exportOptions(settings.value, format.value, overrides.value),
);

/** What "Remember these settings" writes to storage. */
function rememberedSettings(): Partial<Settings> {
  const options = currentOptions.peek();
  const patch: Partial<Settings> = {
    defaultFormat: options.format,
    jpegQuality: options.jpegQuality,
    jpegBackground: options.jpegBackground,
    keepOriginalWhenMatching: options.keepOriginalWhenMatching,
    stripMetadata: options.stripMetadata,
    pdf: options.pdf,
    filenamePattern: options.filenamePattern,
  };
  if (options.delivery !== 'auto') patch.delivery = options.delivery;
  return patch;
}

const persist = () => void saveSettings(rememberedSettings());

export function setOption(change: ExportOverrides): void {
  overrides.value = { ...overrides.peek(), ...change };
}

export function setFormat(next: SaveFormat): void {
  format.value = next;
}

export function setRemember(on: boolean): void {
  remember.value = on;
  if (on) persist();
}

/** Applied once an export starts, so the saved choices are the ones actually used. */
export function rememberIfAsked(): void {
  if (remember.peek()) persist();
}

/**
 * Loads the stored settings and follows later changes. A changed default replaces what the
 * panel currently shows; unchanged ones leave the user's choices alone.
 */
export function initSettings(): () => void {
  let previous: Settings | null = null;
  const apply = (next: Settings) => {
    if (previous?.minSize !== next.minSize) minSize.value = next.minSize;
    if (previous?.defaultFormat !== next.defaultFormat) format.value = next.defaultFormat;
    if (previous) {
      // A setting changed elsewhere wins over a temporary choice made here.
      const kept = Object.entries(overrides.peek()).filter(([key]) => {
        const name = key as keyof Settings;
        return JSON.stringify(previous?.[name]) === JSON.stringify(next[name]);
      });
      overrides.value = Object.fromEntries(kept) as ExportOverrides;
    }
    previous = next;
    settings.value = next;
    markLoaded();
  };

  void loadSettings().then((loaded) => {
    if (!previous) apply(loaded);
  });
  return watchSettings(apply);
}
