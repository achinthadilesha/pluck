import type { SaveFormat } from '../../../shared/types.ts';
import { currentOptions, setFormat } from '../../state/settings.ts';
import { RadioGroup } from '../../../shared/ui/RadioGroup.tsx';

const HINTS: Record<SaveFormat, string> = {
  PNG: 'Lossless, keeps transparency',
  JPEG: 'Smallest files, adjustable',
  PDF: 'Share or print in one file',
};

const OPTIONS = (['PNG', 'JPEG', 'PDF'] as const).map((value) => ({
  value,
  content: (
    <>
      <span class="format-card-name">{value}</span>
      <span class="format-card-hint">{HINTS[value]}</span>
    </>
  ),
}));

export function FormatCards() {
  return (
    <section class="export-section">
      <h2 class="export-heading">Format</h2>
      <RadioGroup
        label="Format"
        class="format-cards"
        optionClass="choice format-card"
        options={OPTIONS}
        value={currentOptions.value.format}
        onChange={setFormat}
      />
    </section>
  );
}
