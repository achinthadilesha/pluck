import { formatBytes, formatDimensions } from '../../shared/format.ts';
import { typeLabel } from '../../shared/mime.ts';
import type { FoundImage } from '../../shared/types.ts';
import { CardContent } from './CardContent.tsx';
import { CheckIcon, ExpandIcon } from './icons.tsx';

interface ImageCardProps {
  image: FoundImage;
  selected: boolean;
  /** True for the one card that Tab reaches; arrow keys move between the rest. */
  tabbable: boolean;
  /** `extend` is true for a Shift-click. */
  onToggle: (extend: boolean) => void;
  onPreview: () => void;
}

export function ImageCard(props: ImageCardProps) {
  const { image, selected, tabbable, onToggle, onPreview } = props;
  const upgraded = image.upgradedVia !== null ? ', upgraded to HD' : '';
  // The visible text must be part of the name (WCAG 2.5.3), so voice control can say it.
  const size = image.bytes === undefined ? '' : ` · ${formatBytes(image.bytes)}`;

  return (
    <li class={selected ? 'card card-selected' : 'card'} data-id={image.id}>
      <button
        type="button"
        class="card-toggle"
        aria-pressed={selected}
        aria-label={`Select ${formatDimensions(image.natural)} ${typeLabel(image.mime)}${size}${upgraded}`}
        tabIndex={tabbable ? 0 : -1}
        onClick={(event) => onToggle(event.shiftKey)}
      >
        <CardContent image={image}>
          <span class="card-check">
            <CheckIcon size={13} />
          </span>
        </CardContent>
      </button>
      <button
        type="button"
        class="card-preview"
        aria-label="Preview image"
        tabIndex={tabbable ? 0 : -1}
        onClick={onPreview}
      >
        <ExpandIcon />
      </button>
    </li>
  );
}
