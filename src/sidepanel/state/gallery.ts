import { computed, signal } from '@preact/signals';
import type { SaveFormat } from '../../shared/types.ts';
import {
  DEFAULT_MIN_SIZE,
  allSelected,
  filterByType,
  isIncluded,
  meetsMinSize,
  selectRange,
  sortImages,
  toggleOne,
  toggleVisible,
  typeChips,
} from './filters.ts';
import type { SortKey, TypeFilter } from './filters.ts';
import { goTo } from './route.ts';
import { images, settings } from './store.ts';

export const minSize = signal<number>(DEFAULT_MIN_SIZE);
export const sortKey = signal<SortKey>('largest');
export const typeFilter = signal<TypeFilter>('all');
export const format = signal<SaveFormat>('JPEG');
export const selected = signal<ReadonlySet<string>>(new Set());

/** Images that pass the minimum size: what the stats and chips count. */
export const eligible = computed(() =>
  images.value.filter(
    (image) => isIncluded(image, settings.value) && meetsMinSize(image, minSize.value),
  ),
);
export const chips = computed(() => typeChips(eligible.value));
export const visible = computed(() =>
  sortImages(filterByType(eligible.value, typeFilter.value), sortKey.value),
);
/** Selected images hidden by a filter stay selected, but are not counted or downloaded. */
export const chosen = computed(() => visible.value.filter((image) => selected.value.has(image.id)));

const visibleIds = () => visible.value.map((image) => image.id);

export const allVisibleSelected = computed(() => allSelected(selected.value, visibleIds()));

/** The last card toggled on its own: where a Shift-click range starts. */
let anchor = '';

export function toggleImage(id: string, extend = false): void {
  if (extend && anchor) {
    selected.value = selectRange(selected.value, visibleIds(), anchor, id);
    return;
  }
  anchor = id;
  selected.value = toggleOne(selected.value, id);
}

/** Ctrl/Cmd+A. */
export function selectAllVisible(): void {
  selected.value = new Set([...selected.value, ...visibleIds()]);
}

export function toggleAllVisible(): void {
  selected.value = toggleVisible(selected.value, visibleIds());
}

/** Selection and type filter belong to one scan; size, sort and format are preferences. */
export function resetGallery(): void {
  anchor = '';
  selected.value = new Set();
  typeFilter.value = 'all';
  goTo({ name: 'gallery' });
}
