import { currentOptions, setOption } from '../../state/settings.ts';

export function Toggles() {
  const { keepOriginalWhenMatching, stripMetadata } = currentOptions.value;

  return (
    <section class="toggles">
      <label class="toggle">
        Keep original if format already matches
        <input
          type="checkbox"
          checked={keepOriginalWhenMatching}
          onChange={(event) => setOption({ keepOriginalWhenMatching: event.currentTarget.checked })}
        />
      </label>
      <label class="toggle">
        Remove location &amp; camera data
        <input
          type="checkbox"
          checked={stripMetadata}
          onChange={(event) => setOption({ stripMetadata: event.currentTarget.checked })}
        />
      </label>
    </section>
  );
}
