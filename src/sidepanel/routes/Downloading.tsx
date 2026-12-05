import { useEffect, useState } from 'preact/hooks';
import { formatByteProgress } from '../../shared/format.ts';
import { ActionBar } from '../components/ActionBar.tsx';
import { DownloadRow } from '../components/DownloadRow.tsx';
import { TitleBar } from '../components/TitleBar.tsx';
import { overallProgress, statusLine } from '../download/summary.ts';
import { cancelDownload } from '../state/download.ts';
import type { DownloadJob } from '../state/download.ts';
import './downloading.css';

/** The current time, refreshed so that "time left" keeps counting down. */
function useClock(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

export function Downloading({ job }: { job: DownloadJob }) {
  const now = useClock();
  const { saved, loadedBytes, totalBytes, fraction } = overallProgress(job.items);
  const percent = Math.floor(fraction * 100);

  return (
    <>
      <TitleBar title="Downloading" />
      <main class="downloading-main">
        <div class="downloading-summary">
          <div class="downloading-numbers">
            <span class="downloading-count tabular">
              {saved} <span class="downloading-total">of {job.items.length}</span>
            </span>
            <span class="downloading-bytes">{formatByteProgress(loadedBytes, totalBytes)}</span>
          </div>
          <div
            class="downloading-bar"
            role="progressbar"
            aria-label="Download progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <div class="downloading-bar-fill" style={{ width: `${percent}%` }} />
          </div>
          <div class="downloading-status">
            {statusLine(
              job.items,
              job.format,
              now - job.startedAt,
              job.bundling ? job.packaging : null,
            )}
          </div>
        </div>
        <ul class="downloading-list" aria-label="Files">
          {job.items.map((item) => (
            <DownloadRow key={item.index} item={item} />
          ))}
        </ul>
      </main>
      <ActionBar>
        <button type="button" class="action" onClick={cancelDownload}>
          Cancel
        </button>
      </ActionBar>
    </>
  );
}
