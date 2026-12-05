/* The section of Export options that depends on the chosen format. */
import { estimateJpegBytes } from '../../../shared/encode/estimate.ts';
import { formatBytes } from '../../../shared/format.ts';
import { JPEG_BACKGROUNDS, JPEG_QUALITY } from '../../../shared/settings.ts';
import type { Settings } from '../../../shared/settings.ts';
import { chosen } from '../../state/gallery.ts';
import { currentOptions, setOption } from '../../state/settings.ts';
import { RadioGroup } from '../../../shared/ui/RadioGroup.tsx';

function JpegSettings() {
  const { jpegQuality, jpegBackground, keepOriginalWhenMatching } = currentOptions.value;
  const estimate = estimateJpegBytes(chosen.value, jpegQuality, keepOriginalWhenMatching);

  return (
    <section class="format-panel">
      <div class="quality-row">
        <label for="quality">Quality</label>
        <span class="quality-value tabular">{jpegQuality}%</span>
      </div>
      <input
        id="quality"
        class="quality-slider"
        type="range"
        min={JPEG_QUALITY.min}
        max={JPEG_QUALITY.max}
        value={jpegQuality}
        onInput={(event) => setOption({ jpegQuality: Number(event.currentTarget.value) })}
      />
      <div class="quality-scale">
        <span>Smaller file</span>
        <span>≈ {formatBytes(estimate)} total</span>
        <span>Best detail</span>
      </div>
      <label class="fill-row">
        Fill transparent areas with
        <select
          class="export-select fill-select"
          value={jpegBackground}
          onChange={(event) => setOption({ jpegBackground: event.currentTarget.value })}
        >
          {Object.entries(JPEG_BACKGROUNDS).map(([name, color]) => (
            <option key={name} value={color}>
              {name}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}

function PngSettings() {
  return (
    <section class="format-panel png-note">
      Lossless, keeps transparency. Files already in PNG are saved as-is — no re-encoding, no
      quality loss.
    </section>
  );
}

const COMBINE = [
  { value: 'one', content: 'All in one PDF' },
  { value: 'each', content: 'One PDF per image' },
] as const;
const PAGE_SIZES = { fit: 'Fit to image', a4: 'A4', letter: 'Letter' } as const;
const MARGINS = { none: 'None', small: 'Small', normal: 'Normal' } as const;

function PdfSettings() {
  const { pdf } = currentOptions.value;
  const change = (patch: Partial<Settings['pdf']>) => setOption({ pdf: { ...pdf, ...patch } });
  const select = <K extends 'pageSize' | 'margin'>(
    title: string,
    key: K,
    choices: Record<Settings['pdf'][K], string>,
  ) => (
    <label class="pdf-field">
      {title}
      <select
        class="export-select pdf-select"
        value={pdf[key]}
        onChange={(event) => change({ [key]: event.currentTarget.value as Settings['pdf'][K] })}
      >
        {Object.entries(choices).map(([value, label]) => (
          <option key={value} value={value}>
            {label as string}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section class="format-panel pdf-panel">
      <div class="combine">
        <span class="combine-title">Combine</span>
        <RadioGroup
          label="PDF combine"
          class="combine-switch"
          optionClass="combine-option"
          options={COMBINE}
          value={pdf.combine}
          onChange={(combine) => change({ combine })}
        />
      </div>
      <div class="pdf-fields">
        {select('Page size', 'pageSize', PAGE_SIZES)}
        {select('Margins', 'margin', MARGINS)}
      </div>
      <span class="pdf-note">Images are embedded at full resolution — no downscaling.</span>
    </section>
  );
}

export function FormatSettings() {
  const { format } = currentOptions.value;
  if (format === 'JPEG') return <JpegSettings />;
  return format === 'PNG' ? <PngSettings /> : <PdfSettings />;
}
