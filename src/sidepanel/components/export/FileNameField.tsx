import { useRef } from 'preact/hooks';
import { archiveName, createNaming, outputName, pathIn } from '../../../shared/download/naming.ts';
import { isArchive, packagingFor } from '../../../shared/exportOptions.ts';
import type { ExportOptions } from '../../../shared/exportOptions.ts';
import type { FoundImage } from '../../../shared/types.ts';
import { chosen, visible } from '../../state/gallery.ts';
import { currentOptions, setOption } from '../../state/settings.ts';
import { page } from '../../state/store.ts';

const TOKENS = ['{site}', '{index}', '{original}', '{alt}', '{date}'];
const EXTENSIONS = { PNG: 'png', JPEG: 'jpg', PDF: 'pdf' } as const;

/** Where the first file will land, built with the same functions as the download itself. */
function previewPath(options: ExportOptions, image: FoundImage, count: number): string {
  const naming = createNaming(options, page.value.url, Math.max(count, 1));
  const size = { width: image.natural.w, height: image.natural.h };
  const name = outputName(naming, image, 1, size, EXTENSIONS[options.format]);
  if (!isArchive(packagingFor(options, count))) return `Downloads/${pathIn(naming, name)}`;
  return `Downloads/${pathIn(naming, archiveName(naming))} → ${name}`;
}

export function FileNameField() {
  const input = useRef<HTMLInputElement>(null);
  const options = currentOptions.value;
  const first = chosen.value[0] ?? visible.value[0];

  const insert = (token: string) => {
    const field = input.current;
    if (!field) return;
    const from = field.selectionStart ?? field.value.length;
    const to = field.selectionEnd ?? from;
    field.setRangeText(token, from, to, 'end');
    field.focus();
    setOption({ filenamePattern: field.value });
  };

  return (
    <section class="export-section">
      <label class="export-heading" for="file-name">
        File name
      </label>
      <input
        id="file-name"
        ref={input}
        class="file-input"
        value={options.filenamePattern}
        spellcheck={false}
        onInput={(event) => setOption({ filenamePattern: event.currentTarget.value })}
      />
      <div class="tokens">
        {TOKENS.map((token) => (
          <button
            key={token}
            type="button"
            class="token"
            aria-label={`Insert ${token}`}
            onClick={() => insert(token)}
          >
            {token}
          </button>
        ))}
      </div>
      {first && (
        <span class="preview">
          Preview: <b>{previewPath(options, first, chosen.value.length)}</b>
        </span>
      )}
    </section>
  );
}
