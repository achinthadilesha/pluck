import type { SaveFormat } from '../../shared/types.ts';
import { RadioGroup } from '../../shared/ui/RadioGroup.tsx';
import './format-switch.css';

const FORMATS = (['PNG', 'JPEG', 'PDF'] as const).map((value) => ({ value, content: value }));

interface FormatSwitchProps {
  value: SaveFormat;
  onChange: (format: SaveFormat) => void;
}

export function FormatSwitch({ value, onChange }: FormatSwitchProps) {
  return (
    <RadioGroup
      label="Save format"
      class="format-switch"
      optionClass="format-option"
      options={FORMATS}
      value={value}
      onChange={onChange}
    />
  );
}
