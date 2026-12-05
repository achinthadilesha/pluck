import { formatBytes } from '../../shared/format.ts';
import { isActive } from '../download/types.ts';
import type { DownloadItem } from '../download/types.ts';
import { CheckIcon } from './icons.tsx';
import './download-row.css';

function Detail({ item }: { item: DownloadItem }) {
  if (item.phase === 'saved') {
    return <div class="row-status row-saved">Saved · {formatBytes(item.savedBytes)}</div>;
  }
  if (isActive(item.phase)) {
    return (
      <div class="row-bar">
        <div class="row-bar-fill" style={{ width: `${Math.floor(item.progress * 100)}%` }} />
      </div>
    );
  }
  if (item.phase === 'failed') return <div class="row-status row-failed">Couldn’t save</div>;
  return <div class="row-status">{item.phase === 'cancelled' ? 'Cancelled' : 'Waiting'}</div>;
}

export function DownloadRow({ item }: { item: DownloadItem }) {
  return (
    <li class="row">
      <img class="row-thumb" src={item.image.resolvedUrl} alt="" loading="lazy" decoding="async" />
      <div class="row-text">
        <div class="row-name">{item.fileName}</div>
        <Detail item={item} />
      </div>
      {item.phase === 'saved' && <CheckIcon size={20} />}
      {isActive(item.phase) && (
        <span class="row-percent tabular">{Math.floor(item.progress * 100)}%</span>
      )}
    </li>
  );
}
