/* How stored values appear on the options page, and back. */
import { DEFAULT_SETTINGS } from '../shared/settings.ts';

const ROOT = 'Downloads/';

/** "Pluck/{site}" is shown as "Downloads/Pluck/{site}". */
export const folderToField = (pattern: string) => `${ROOT}${pattern}`;

/** Files can only go below Downloads, so a leading "Downloads/" is not part of the pattern. */
export function folderFromField(value: string): string {
  const pattern = value
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/^downloads(\/+|$)/i, '')
    .replace(/\/+$/, '');
  return pattern || DEFAULT_SETTINGS.folderPattern;
}

/** "Alt+Shift+P" → "Alt + Shift + P"; macOS reports symbols such as "⌥⇧P". */
export function formatShortcut(shortcut: string | undefined): string {
  return shortcut ? shortcut.split('+').join(' + ') : 'Not set';
}
