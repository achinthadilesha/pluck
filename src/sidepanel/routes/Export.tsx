import { formatBytes } from '../../shared/format.ts';
import { BackHeader } from '../components/BackHeader.tsx';
import { Delivery } from '../components/export/Delivery.tsx';
import { FileNameField } from '../components/export/FileNameField.tsx';
import { FormatCards } from '../components/export/FormatCards.tsx';
import { FormatSettings } from '../components/export/FormatSettings.tsx';
import { Toggles } from '../components/export/Toggles.tsx';
import { startDownload } from '../state/download.ts';
import { exportLabel, totalBytes } from '../state/filters.ts';
import { chosen } from '../state/gallery.ts';
import { currentOptions, remember, rememberIfAsked, setRemember } from '../state/settings.ts';
import './export.css';

export function Export() {
  const images = chosen.value;
  const options = currentOptions.value;

  return (
    <>
      <BackHeader title="Export options">
        <span class="export-count">
          {images.length} {images.length === 1 ? 'image' : 'images'} ·{' '}
          {formatBytes(totalBytes(images))}
        </span>
      </BackHeader>
      <main class="export-body">
        <FormatCards />
        <FormatSettings />
        <Delivery />
        <FileNameField />
        <Toggles />
      </main>
      <footer class="export-footer">
        <button
          type="button"
          class="export-cta"
          disabled={images.length === 0}
          onClick={() => {
            rememberIfAsked();
            void startDownload(chosen.peek(), currentOptions.peek());
          }}
        >
          {exportLabel(images.length, options.format, options.pdf.combine)}
        </button>
        <label class="remember">
          <input
            type="checkbox"
            checked={remember.value}
            onChange={(event) => setRemember(event.currentTarget.checked)}
          />
          Remember these settings
        </label>
      </footer>
    </>
  );
}
