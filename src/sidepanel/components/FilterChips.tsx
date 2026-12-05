import { chips, typeFilter } from '../state/gallery.ts';
import './filter-chips.css';

export function FilterChips() {
  return (
    <section class="chips" aria-label="Filter by type">
      {chips.value.map((chip) => (
        <button
          key={chip.key}
          type="button"
          class="chip"
          aria-pressed={typeFilter.value === chip.key}
          onClick={() => (typeFilter.value = chip.key)}
        >
          {chip.label} <span class="chip-count">{chip.count}</span>
        </button>
      ))}
    </section>
  );
}
