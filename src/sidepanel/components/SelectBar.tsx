import { allVisibleSelected, toggleAllVisible, visible } from '../state/gallery.ts';
import { duplicates } from '../state/store.ts';
import { CheckIcon } from './icons.tsx';
import './select-bar.css';

export function SelectBar() {
  return (
    <section class="select-bar" aria-label="Selection">
      <button
        type="button"
        class="select-all"
        aria-pressed={allVisibleSelected.value}
        disabled={visible.value.length === 0}
        onClick={toggleAllVisible}
      >
        <span class="select-all-box">
          <CheckIcon size={12} />
        </span>
        Select all visible
      </button>
      <span class="duplicates">Duplicates hidden · {duplicates.value}</span>
    </section>
  );
}
