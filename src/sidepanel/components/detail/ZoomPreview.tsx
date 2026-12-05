import { useState } from 'preact/hooks';
import type { FoundImage } from '../../../shared/types.ts';

/** The image fitted into the frame, or at its real size with scrolling. */
export function ZoomPreview({ image }: { image: FoundImage }) {
  const [actualSize, setActualSize] = useState(false);

  return (
    <div class="zoom">
      <div
        class={actualSize ? 'zoom-frame zoom-actual' : 'zoom-frame'}
        // Reachable by keyboard so the zoomed image can be scrolled.
        tabIndex={actualSize ? 0 : undefined}
        role={actualSize ? 'region' : undefined}
        aria-label={actualSize ? 'Image at full size' : undefined}
      >
        <img class="zoom-image" src={image.resolvedUrl} alt={image.alt ?? 'Selected image'} />
      </div>
      <button type="button" class="zoom-button" onClick={() => setActualSize(!actualSize)}>
        {actualSize ? 'Fit' : 'Zoom 100%'}
      </button>
    </div>
  );
}
