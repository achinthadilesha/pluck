import { useState } from 'preact/hooks';
import { formatBytes, formatPageUrl } from '../../shared/format.ts';
import { eligible } from '../state/gallery.ts';
import { totalBytes } from '../state/filters.ts';
import { page } from '../state/store.ts';
import './page-summary.css';

function PageIcon({ url }: { url: string | undefined }) {
  const [broken, setBroken] = useState<string>();
  if (!url || broken === url) return <span class="page-icon" />;
  return <img class="page-icon page-icon-image" src={url} alt="" onError={() => setBroken(url)} />;
}

function Stat({ value, label, accent }: { value: string; label: string; accent?: boolean }) {
  return (
    <div class={accent ? 'stat stat-accent' : 'stat'}>
      <div class="stat-value">{value}</div>
      <div class="stat-label">{label}</div>
    </div>
  );
}

/** Page address and the three headline numbers. */
export function PageSummary() {
  const found = eligible.value;
  const upgraded = found.filter((image) => image.upgradedVia !== null).length;
  const { url, iconUrl } = page.value;

  return (
    <section class="page-summary" aria-label="Page summary">
      <div class="page-row">
        <PageIcon url={iconUrl} />
        <span class="page-url">{formatPageUrl(url)}</span>
      </div>
      <div class="stats">
        <Stat value={String(found.length)} label="images found" />
        <Stat value={String(upgraded)} label="upgraded to HD" accent />
        <Stat value={formatBytes(totalBytes(found))} label="at full size" />
      </div>
    </section>
  );
}
