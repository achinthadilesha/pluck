import { Section, Toggle } from '../fields.tsx';
import { change, settings } from '../state.ts';

export function OnThePage() {
  const current = settings.value;

  return (
    <Section id="onpage" title="On the page">
      <Toggle
        title="Show download button when hovering an image"
        description="Appears on images larger than 200 px"
        checked={current.hoverButton}
        onChange={(hoverButton) => change({ hoverButton })}
      />
      <Toggle
        title="Add “Pluck original as” to the right-click menu"
        checked={current.contextMenu}
        onChange={(contextMenu) => change({ contextMenu })}
      />
    </Section>
  );
}
