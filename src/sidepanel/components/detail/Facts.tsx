import { useState } from 'preact/hooks';
import { formatBytes } from '../../../shared/format.ts';
import { typeLabel } from '../../../shared/mime.ts';
import type { FoundImage } from '../../../shared/types.ts';
import { copyUrl } from '../../state/imageActions.ts';
import { CheckIcon, CopyIcon } from '../icons.tsx';

const displayUrl = (url: string) =>
  /^https?:/i.test(url) ? url.replace(/^https?:\/\//i, '') : 'Embedded in the page';

export function Facts({ image }: { image: FoundImage }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await copyUrl(image);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <dl class="facts">
      <dt>Type</dt>
      <dd class="fact-strong">{typeLabel(image.mime)}</dd>
      <dt>File size</dt>
      <dd class="fact-strong">
        {image.bytes === undefined ? 'Unknown' : formatBytes(image.bytes)}
      </dd>
      <dt>Alt text</dt>
      <dd>{image.alt ?? 'None'}</dd>
      <dt>Source</dt>
      <dd class="fact-source">
        <span class="fact-url" title={image.resolvedUrl.slice(0, 500)}>
          {displayUrl(image.resolvedUrl)}
        </span>
        <button
          type="button"
          class="copy-url"
          aria-label={copied ? 'Copied' : 'Copy image URL'}
          onClick={() => void copy()}
        >
          {copied ? <CheckIcon size={14} /> : <CopyIcon />}
        </button>
      </dd>
    </dl>
  );
}
