import type { ComponentChildren } from 'preact';
import { radioKeyTarget } from './radio.ts';

export interface RadioOption<T extends string> {
  value: T;
  content: ComponentChildren;
}

interface RadioGroupProps<T extends string> {
  label: string;
  options: readonly RadioOption<T>[];
  value: T;
  onChange: (value: T) => void;
  class: string;
  optionClass: string;
}

/** Buttons that behave as radio buttons: one tab stop, arrow keys to move and choose. */
export function RadioGroup<T extends string>(props: RadioGroupProps<T>) {
  const { label, options, value, onChange, optionClass } = props;

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const target = radioKeyTarget(event.key, index, options.length);
    const next = target === null ? undefined : options[target];
    if (target === null || !next) return;
    event.preventDefault();
    onChange(next.value);
    const group = (event.currentTarget as HTMLElement).parentElement;
    group?.querySelectorAll('button')[target]?.focus();
  };

  return (
    <div class={props.class} role="radiogroup" aria-label={label}>
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          class={optionClass}
          role="radio"
          aria-checked={option.value === value}
          // Roving tabindex: Tab reaches the group once.
          tabIndex={option.value === value ? 0 : -1}
          onClick={() => onChange(option.value)}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          {option.content}
        </button>
      ))}
    </div>
  );
}
