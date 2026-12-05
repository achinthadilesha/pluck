import { formatDimensions } from '../../../shared/format.ts';
import type { FoundImage } from '../../../shared/types.ts';
import { upgradeSummary } from '../../../shared/upgradeText.ts';
import { ArrowIcon } from '../icons.tsx';

export function Comparison({ image }: { image: FoundImage }) {
  const { displayed, natural } = image;
  const onPage = displayed.w > 0 && displayed.h > 0;

  return (
    <div class="comparison">
      <div class="comparison-row">
        <div class="comparison-side">
          <div class="shown-label">Shown on page</div>
          <div class="shown-size tabular">{onPage ? formatDimensions(displayed) : 'Hidden'}</div>
        </div>
        <ArrowIcon />
        <div class="comparison-side">
          <div class="download-label">You’ll download</div>
          <div class="download-size tabular">{formatDimensions(natural)}</div>
        </div>
      </div>
      <div class="comparison-summary">{upgradeSummary(image)}</div>
    </div>
  );
}
