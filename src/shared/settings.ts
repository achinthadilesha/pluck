/** The user's settings (HANDOFF §7), kept in chrome.storage.sync. */
export interface Settings {
  alwaysOriginal: boolean;
  includeCssBackgrounds: boolean;
  includeIconsSvg: boolean;
  minSize: number;
  defaultFormat: 'PNG' | 'JPEG' | 'PDF';
  jpegQuality: number;
  jpegBackground: string;
  pdf: {
    combine: 'one' | 'each';
    pageSize: 'fit' | 'a4' | 'letter';
    margin: 'none' | 'small' | 'normal';
  };
  delivery: 'files' | 'zip';
  zipThreshold: 20 | 10 | 0;
  filenamePattern: string;
  folderPattern: string;
  keepOriginalWhenMatching: boolean;
  stripMetadata: boolean;
  hoverButton: boolean;
  contextMenu: boolean;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  alwaysOriginal: true,
  includeCssBackgrounds: true,
  includeIconsSvg: false,
  minSize: 300,
  defaultFormat: 'JPEG',
  jpegQuality: 92,
  jpegBackground: '#FFFFFF',
  pdf: { combine: 'one', pageSize: 'fit', margin: 'none' },
  delivery: 'files',
  zipThreshold: 20,
  filenamePattern: '{site}-{index}-{width}x{height}',
  folderPattern: 'Pluck/{site}',
  keepOriginalWhenMatching: true,
  stripMetadata: true,
  hoverButton: true,
  contextMenu: true,
};

export const JPEG_QUALITY = { min: 60, max: 100 } as const;
/** Choices for "Fill transparent areas with". */
export const JPEG_BACKGROUNDS = { White: '#FFFFFF', Black: '#000000' } as const;

export const SETTINGS_KEY = 'settings';

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null;

/**
 * Turns whatever is in storage into valid settings: unknown or malformed values fall back to
 * the default, so an old or hand-edited entry can never break the extension.
 */
export function normalizeSettings(raw: unknown): Settings {
  const stored = isObject(raw) ? raw : {};
  const pdf = isObject(stored['pdf']) ? stored['pdf'] : {};
  const d = DEFAULT_SETTINGS;

  const flag = (key: keyof Settings) =>
    typeof stored[key] === 'boolean' ? stored[key] : (d[key] as boolean);
  const oneOf = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(value as T) ? (value as T) : fallback;
  const text = (value: unknown, fallback: string) =>
    typeof value === 'string' && value.trim() ? value : fallback;
  const number = (value: unknown, min: number, max: number, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.min(max, Math.max(min, Math.round(value)))
      : fallback;

  return {
    alwaysOriginal: flag('alwaysOriginal'),
    includeCssBackgrounds: flag('includeCssBackgrounds'),
    includeIconsSvg: flag('includeIconsSvg'),
    minSize: number(stored['minSize'], 0, 10_000, d.minSize),
    defaultFormat: oneOf(stored['defaultFormat'], ['PNG', 'JPEG', 'PDF'], d.defaultFormat),
    jpegQuality: number(stored['jpegQuality'], JPEG_QUALITY.min, JPEG_QUALITY.max, d.jpegQuality),
    jpegBackground: oneOf<string>(
      stored['jpegBackground'],
      Object.values(JPEG_BACKGROUNDS),
      d.jpegBackground,
    ),
    pdf: {
      combine: oneOf(pdf['combine'], ['one', 'each'], d.pdf.combine),
      pageSize: oneOf(pdf['pageSize'], ['fit', 'a4', 'letter'], d.pdf.pageSize),
      margin: oneOf(pdf['margin'], ['none', 'small', 'normal'], d.pdf.margin),
    },
    delivery: oneOf(stored['delivery'], ['files', 'zip'], d.delivery),
    zipThreshold: oneOf(stored['zipThreshold'], [20, 10, 0], d.zipThreshold),
    filenamePattern: text(stored['filenamePattern'], d.filenamePattern),
    folderPattern: text(stored['folderPattern'], d.folderPattern),
    keepOriginalWhenMatching: flag('keepOriginalWhenMatching'),
    stripMetadata: flag('stripMetadata'),
    hoverButton: flag('hoverButton'),
    contextMenu: flag('contextMenu'),
  } as Settings;
}

export async function loadSettings(): Promise<Settings> {
  try {
    const stored = await chrome.storage.sync.get(SETTINGS_KEY);
    return normalizeSettings(stored[SETTINGS_KEY]);
  } catch {
    return normalizeSettings(undefined);
  }
}

/** Saves are queued, so two quick changes cannot overwrite each other. */
let queue: Promise<unknown> = Promise.resolve();

export function saveSettings(patch: Partial<Settings>): Promise<void> {
  const next = queue.then(async () => {
    const settings = normalizeSettings({ ...(await loadSettings()), ...patch });
    await chrome.storage.sync.set({ [SETTINGS_KEY]: settings });
  });
  queue = next.catch(() => {});
  return next;
}

/** Calls `onChange` whenever the settings change, from this or any other part of Pluck. */
export function watchSettings(onChange: (settings: Settings) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    const change = changes[SETTINGS_KEY];
    if (area === 'sync' && change) onChange(normalizeSettings(change.newValue));
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
