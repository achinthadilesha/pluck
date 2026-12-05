import { eligible } from '../state/gallery.ts';
import { CardContent } from './CardContent.tsx';
import './scan-grid.css';

/** One screenful, fading out as in the design. */
const SKELETON_SHADES = [1, 1, 2, 2, 3, 3];

/**
 * Placeholders that real cards replace as images arrive. Cards stay in arrival order and
 * cannot be selected until the gallery takes over.
 */
export function ScanGrid() {
  const found = eligible.value;

  return (
    <main class="scan-scroll" aria-busy="true">
      <ul class="scan-grid">
        {found.map((image) => (
          <li key={image.id} class="card">
            <CardContent image={image} />
          </li>
        ))}
        {SKELETON_SHADES.slice(found.length).map((shade, index) => (
          <li key={`skeleton-${index}`} class={`skeleton skeleton-${shade}`} aria-hidden="true" />
        ))}
      </ul>
    </main>
  );
}
