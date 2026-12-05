import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { flush } from './state.ts';

interface SectionProps {
  id: string;
  title: string;
  description?: string;
  children: ComponentChildren;
}

export function Section({ id, title, description, children }: SectionProps) {
  return (
    <section id={id} class="card" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} class={description ? 'card-title' : 'card-title card-title-spaced'}>
        {title}
      </h2>
      {description && <p class="card-description">{description}</p>}
      {children}
    </section>
  );
}

interface ToggleProps {
  title: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Toggle({ title, description, checked, onChange }: ToggleProps) {
  return (
    <label class="setting setting-toggle">
      <span>
        <span class="setting-title">{title}</span>
        {description && <span class="setting-description">{description}</span>}
      </span>
      <input
        type="checkbox"
        class="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
    </label>
  );
}

interface SelectRowProps {
  title: string;
  value: string;
  choices: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
}

export function SelectRow({ title, value, choices, onChange }: SelectRowProps) {
  return (
    <label class="setting">
      <span class="setting-title">{title}</span>
      <select
        class="field field-select"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        {choices.map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface TextRowProps {
  title: string;
  value: string;
  onChange: (value: string) => void;
}

/** Shows exactly what is typed; the stored form takes over when the field is left. */
export function TextRow({ title, value, onChange }: TextRowProps) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <label class="setting">
      <span class="setting-title">{title}</span>
      <input
        class="field field-text"
        value={draft ?? value}
        spellcheck={false}
        onInput={(event) => setDraft(event.currentTarget.value)}
        onChange={(event) => {
          onChange(event.currentTarget.value);
          setDraft(null);
          flush();
        }}
      />
    </label>
  );
}
