import type { ComponentChildren } from 'preact';
import { formatBytes, formatDimensions } from '../../shared/format.ts';
import { typeLabel } from '../../shared/mime.ts';
import type { FoundImage } from '../../shared/types.ts';
import './image-card.css';

interface CardContentProps {
  image: FoundImage;
  /** Overlaid on the thumbnail, such as the selection check. */
  children?: ComponentChildren;
}

/** Thumbnail, HD badge, dimensions, type and file size. */
export function CardContent({ image, children }: CardContentProps) {
  const type = typeLabel(image.mime);

  return (
    <>
      <span class="card-thumb">
        <img class="card-image" src={image.resolvedUrl} alt="" loading="lazy" decoding="async" />
        {children}
        {image.upgradedVia !== null && (
          // The card's name already says "upgraded to HD".
          <span class="card-badge" aria-hidden="true">
            HD ↑
          </span>
        )}
      </span>
      <span class="card-text">
        <span class="card-dimensions tabular">{formatDimensions(image.natural)}</span>{' '}
        <span class="card-meta">
          {image.bytes === undefined ? type : `${type} · ${formatBytes(image.bytes)}`}
        </span>
      </span>
    </>
  );
}
