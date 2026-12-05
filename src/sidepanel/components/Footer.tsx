import { formatBytes } from '../../shared/format.ts';
import { startDownload } from '../state/download.ts';
import { downloadLabel, totalBytes } from '../state/filters.ts';
import { chosen } from '../state/gallery.ts';
import { goTo } from '../state/route.ts';
import { currentOptions, setFormat } from '../state/settings.ts';
import { FormatSwitch } from './FormatSwitch.tsx';
import { ChevronRightIcon, DownloadIcon } from './icons.tsx';
import './footer.css';

export function Footer() {
  const count = chosen.value.length;
  const { format } = currentOptions.value;

  return (
    <footer class="footer">
      <div class="footer-row">
        <span class="footer-count" aria-live="polite">
          {count} selected{' '}
          <span class="footer-size">· {formatBytes(totalBytes(chosen.value))}</span>
        </span>
        <button type="button" class="footer-link" onClick={() => goTo({ name: 'export' })}>
          Export options
          <ChevronRightIcon />
        </button>
      </div>
      <FormatSwitch value={format} onChange={setFormat} />
      <button
        type="button"
        class="footer-download"
        disabled={count === 0}
        onClick={() => void startDownload(chosen.value, currentOptions.peek())}
      >
        <DownloadIcon />
        {downloadLabel(count, format)}
      </button>
    </footer>
  );
}
