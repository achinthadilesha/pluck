import { SORTS, minSizeChoices } from '../state/filters.ts';
import type { SortKey } from '../state/filters.ts';
import { minSize, sortKey } from '../state/gallery.ts';
import { settings } from '../state/store.ts';
import './sort-controls.css';

const isSortKey = (value: string): value is SortKey => Object.hasOwn(SORTS, value);

export function SortControls() {
  return (
    <section class="controls" aria-label="Size and sort">
      <label class="control">
        Min
        <select
          class="control-select"
          aria-label="Minimum size"
          value={minSize.value}
          onChange={(event) => (minSize.value = Number(event.currentTarget.value))}
        >
          {minSizeChoices(settings.value.minSize).map((size) => (
            <option key={size} value={size}>
              {size === 0 ? 'Any size' : `≥ ${size} px`}
            </option>
          ))}
        </select>
      </label>
      <label class="control">
        Sort
        <select
          class="control-select"
          aria-label="Sort"
          value={sortKey.value}
          onChange={(event) => {
            const { value } = event.currentTarget;
            if (isSortKey(value)) sortKey.value = value;
          }}
        >
          {Object.entries(SORTS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
