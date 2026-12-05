import { isArchive, packagingFor } from '../../../shared/exportOptions.ts';
import { RadioGroup } from '../../../shared/ui/RadioGroup.tsx';
import { chosen } from '../../state/gallery.ts';
import { currentOptions, setOption } from '../../state/settings.ts';

const OPTIONS = [
  { value: 'files', content: 'Separate files' },
  { value: 'zip', content: 'One .zip' },
] as const;

export function Delivery() {
  // Shows what will happen: above the threshold, .zip is picked automatically.
  const zipped = isArchive(packagingFor(currentOptions.value, chosen.value.length));

  return (
    <section class="export-section">
      <h2 class="export-heading">Save as</h2>
      <RadioGroup
        label="Save as"
        class="delivery"
        optionClass="choice delivery-option"
        options={OPTIONS}
        value={zipped ? 'zip' : 'files'}
        onChange={(delivery) => setOption({ delivery })}
      />
    </section>
  );
}
