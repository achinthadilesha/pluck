/* Pure gallery logic: filtering, sorting, selection and labels. */
import { IMAGE_TYPES, isSupportedMime } from '../../shared/mime.ts';
import type { ImageMime } from '../../shared/mime.ts';
import type { FoundImage, SaveFormat } from '../../shared/types.ts';

/** Long-edge minimums offered in the "Min" menu; 0 means any size. */
export const MIN_SIZES = [0, 300, 500, 1000] as const;
export const DEFAULT_MIN_SIZE = 300;

export const SORTS = { largest: 'Largest', page: 'Page order', 'file-size': 'File size' } as const;
export type SortKey = keyof typeof SORTS;

export type TypeFilter = 'all' | ImageMime;

export interface TypeChip {
  key: TypeFilter;
  label: string;
  count: number;
}

/** Chips that are listed even when the page has none of that type. */
const ALWAYS_LISTED: readonly ImageMime[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
];

/** SVGs smaller than this are icons rather than pictures. */
export const ICON_LONG_EDGE = 128;

/** The "Finding images" settings that decide what is listed at all. */
export function isIncluded(
  { source, mime, natural }: FoundImage,
  include: { includeCssBackgrounds: boolean; includeIconsSvg: boolean },
): boolean {
  if (!include.includeCssBackgrounds && source === 'css-bg') return false;
  const icon = mime === 'image/svg+xml' && Math.max(natural.w, natural.h) < ICON_LONG_EDGE;
  return include.includeIconsSvg || !icon;
}

/** The fixed choices, plus the stored setting when it is something else. */
export function minSizeChoices(setting: number): number[] {
  return [...new Set([...MIN_SIZES, setting])].sort((a, b) => a - b);
}

export function meetsMinSize({ natural }: FoundImage, minSize: number): boolean {
  return Math.max(natural.w, natural.h) >= minSize;
}

export function typeChips(images: readonly FoundImage[]): TypeChip[] {
  const chips: TypeChip[] = [{ key: 'all', label: 'All', count: images.length }];
  for (const mime of Object.keys(IMAGE_TYPES).filter(isSupportedMime)) {
    const count = images.filter((image) => image.mime === mime).length;
    if (count > 0 || ALWAYS_LISTED.includes(mime)) {
      chips.push({ key: mime, label: IMAGE_TYPES[mime], count });
    }
  }
  return chips;
}

export function filterByType(images: readonly FoundImage[], type: TypeFilter): FoundImage[] {
  return images.filter((image) => type === 'all' || image.mime === type);
}

const pixelCount = (image: FoundImage) => image.natural.w * image.natural.h;

export function sortImages(images: readonly FoundImage[], sort: SortKey): FoundImage[] {
  const compare: Record<SortKey, (a: FoundImage, b: FoundImage) => number> = {
    largest: (a, b) => pixelCount(b) - pixelCount(a),
    page: () => 0,
    'file-size': (a, b) => (b.bytes ?? 0) - (a.bytes ?? 0),
  };
  // Page position breaks ties, so the order does not depend on which image loaded first.
  return [...images].sort((a, b) => compare[sort](a, b) || a.domIndex - b.domIndex);
}

export function totalBytes(images: readonly FoundImage[]): number {
  return images.reduce((sum, image) => sum + (image.bytes ?? 0), 0);
}

export function toggleOne(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (!next.delete(id)) next.add(id);
  return next;
}

export function allSelected(selected: ReadonlySet<string>, ids: readonly string[]): boolean {
  return ids.length > 0 && ids.every((id) => selected.has(id));
}

/** "Select all visible": selects every visible image, or clears them if all already are. */
export function toggleVisible(
  selected: ReadonlySet<string>,
  visibleIds: readonly string[],
): Set<string> {
  const next = new Set(selected);
  const clear = allSelected(selected, visibleIds);
  for (const id of visibleIds) {
    if (clear) next.delete(id);
    else next.add(id);
  }
  return next;
}

/** Shift-click: selects everything from the last toggled card to this one. */
export function selectRange(
  selected: ReadonlySet<string>,
  ids: readonly string[],
  from: string,
  to: string,
): Set<string> {
  const a = ids.indexOf(from);
  const b = ids.indexOf(to);
  const next = new Set(selected);
  if (b === -1) return next;
  // Without a starting point in view, only the clicked card is selected.
  const [first, last] = a === -1 ? [b, b] : [Math.min(a, b), Math.max(a, b)];
  for (const id of ids.slice(first, last + 1)) next.add(id);
  return next;
}

export function downloadLabel(count: number, format: SaveFormat): string {
  if (count === 0) return 'Select images to download';
  return format === 'PDF' ? `Save ${count} as PDF` : `Download ${count} as ${format}`;
}

/** The button on Export options, which also says how a PDF will be put together. */
export function exportLabel(count: number, format: SaveFormat, combine: 'one' | 'each'): string {
  if (count === 0 || format !== 'PDF') return downloadLabel(count, format);
  if (combine === 'each') return `Save ${count} ${count === 1 ? 'PDF' : 'PDFs'}`;
  return `Save ${count} ${count === 1 ? 'image' : 'images'} as 1 PDF`;
}
