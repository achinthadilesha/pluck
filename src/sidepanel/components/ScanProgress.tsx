import { eligible } from '../state/gallery.ts';
import { progress } from '../state/store.ts';
import './scan-progress.css';

export function ScanProgress() {
  const count = eligible.value.length;
  const { checked, total } = progress.value;
  const percent = total === 0 ? 0 : Math.floor((checked / total) * 100);

  return (
    <div class="scan-progress">
      <h2 class="scan-title">Scanning page…</h2>
      <p class="scan-summary">
        Found {count} {count === 1 ? 'image' : 'images'} so far. Looking for the original, full-size
        version of each one.
      </p>
      <div
        class="scan-bar"
        role="progressbar"
        aria-label="Scan progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div class="scan-bar-fill" style={{ width: `${percent}%` }} />
      </div>
      <div class="scan-caption">
        <span>Checking srcset, links &amp; CSS backgrounds</span>
        <span class="scan-percent tabular">{percent}%</span>
      </div>
    </div>
  );
}
