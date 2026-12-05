import { SelectRow, Section, Toggle } from '../fields.tsx';
import { change, settings } from '../state.ts';

/** In the order of the mockup. */
const SIZES = [300, 100, 500, 0];

export function FindingImages() {
  const current = settings.value;
  const sizes = SIZES.includes(current.minSize) ? SIZES : [current.minSize, ...SIZES];

  return (
    <Section
      id="finding"
      title="Finding images"
      description="How hard Pluck looks for the biggest version of every image."
    >
      <Toggle
        title="Always get the original resolution"
        description="Checks srcset, linked full-size files and known CDN size parameters"
        checked={current.alwaysOriginal}
        onChange={(alwaysOriginal) => change({ alwaysOriginal })}
      />
      <Toggle
        title="Include CSS background images"
        description="Hero banners and cards often hide their images here"
        checked={current.includeCssBackgrounds}
        onChange={(includeCssBackgrounds) => change({ includeCssBackgrounds })}
      />
      <Toggle
        title="Include icons and SVGs"
        checked={current.includeIconsSvg}
        onChange={(includeIconsSvg) => change({ includeIconsSvg })}
      />
      <SelectRow
        title="Hide images smaller than"
        value={String(current.minSize)}
        choices={sizes.map((size) => [String(size), size === 0 ? 'Show all' : `${size} px`])}
        onChange={(value) => change({ minSize: Number(value) })}
      />
    </Section>
  );
}
