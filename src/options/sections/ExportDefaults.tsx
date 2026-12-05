import { JPEG_QUALITY } from '../../shared/settings.ts';
import type { Settings } from '../../shared/settings.ts';
import { RadioGroup } from '../../shared/ui/RadioGroup.tsx';
import { Section, SelectRow, TextRow } from '../fields.tsx';
import { change, settings } from '../state.ts';
import { folderFromField, folderToField } from '../values.ts';

const FORMATS = (['PNG', 'JPEG', 'PDF'] as const).map((value) => ({ value, content: value }));

export function ExportDefaults() {
  const current = settings.value;

  return (
    <Section id="export" title="Export defaults">
      <div class="setting">
        <span class="setting-title">Default format</span>
        <RadioGroup
          label="Default format"
          class="segments"
          optionClass="segment"
          options={FORMATS}
          value={current.defaultFormat}
          onChange={(defaultFormat) => change({ defaultFormat })}
        />
      </div>
      <label class="setting">
        <span class="setting-title">JPEG quality</span>
        <span class="quality">
          <input
            type="range"
            class="quality-range"
            min={JPEG_QUALITY.min}
            max={JPEG_QUALITY.max}
            value={current.jpegQuality}
            onInput={(event) => change({ jpegQuality: Number(event.currentTarget.value) })}
          />
          <b class="quality-number tabular">{current.jpegQuality}%</b>
        </span>
      </label>
      <SelectRow
        title="PDF page size"
        value={current.pdf.pageSize}
        choices={[
          ['fit', 'Fit to image'],
          ['a4', 'A4'],
          ['letter', 'Letter'],
        ]}
        onChange={(value) =>
          change({ pdf: { ...current.pdf, pageSize: value as Settings['pdf']['pageSize'] } })
        }
      />
      <TextRow
        title="File name pattern"
        value={current.filenamePattern}
        onChange={(value) => change({ filenamePattern: value })}
      />
      <TextRow
        title="Save into"
        value={folderToField(current.folderPattern)}
        onChange={(value) => change({ folderPattern: folderFromField(value) })}
      />
      <SelectRow
        title="Bundle into a .zip when saving more than"
        value={String(current.zipThreshold)}
        choices={[
          ['20', '20 images'],
          ['10', '10 images'],
          ['0', 'Never'],
        ]}
        onChange={(value) => change({ zipThreshold: Number(value) as Settings['zipThreshold'] })}
      />
    </Section>
  );
}
