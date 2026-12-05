import { signal } from '@preact/signals';
import { DEFAULT_SETTINGS } from '../../shared/settings.ts';
import type { Settings } from '../../shared/settings.ts';
import type { FoundImage } from '../../shared/types.ts';

export type ScanStatus = 'scanning' | 'done' | 'unavailable';

/** Why the page in view cannot be scanned. */
export type Unavailable = 'restricted' | 'file' | 'pdf' | 'refused';

export interface PageInfo {
  url: string;
  iconUrl: string | undefined;
}

export const settings = signal<Settings>({ ...DEFAULT_SETTINGS });

/** What the current scan has produced. */
export const status = signal<ScanStatus>('scanning');
export const unavailable = signal<Unavailable>('restricted');
export const page = signal<PageInfo>({ url: '', iconUrl: undefined });
export const images = signal<readonly FoundImage[]>([]);
export const duplicates = signal(0);
/** Images checked so far, out of those found on the page. */
export const progress = signal({ checked: 0, total: 0 });
