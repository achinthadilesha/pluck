import { isArchive } from '../../shared/exportOptions.ts';
import { formatBytes } from '../../shared/format.ts';
import { ActionBar } from '../components/ActionBar.tsx';
import { CheckIcon, WarningIcon } from '../components/icons.tsx';
import { TitleBar } from '../components/TitleBar.tsx';
import { doneTitle, notices } from '../download/summary.ts';
import { closeDownload, showInFolder } from '../state/download.ts';
import type { DownloadJob } from '../state/download.ts';
import './done.css';

export function Done({ job }: { job: DownloadJob }) {
  const saved = job.items.filter((item) => item.phase === 'saved');
  const bytes = job.bundleBytes ?? saved.reduce((sum, item) => sum + item.savedBytes, 0);
  const fullSize = !saved.some((item) => item.notes.includes('downscaled'));
  const warnings = notices(job.items);

  return (
    <>
      <TitleBar title="Done" />
      <main class="done">
        <span class={saved.length > 0 ? 'done-icon' : 'done-icon done-icon-failed'}>
          {saved.length > 0 ? <CheckIcon size={36} /> : <WarningIcon />}
        </span>
        <div role="status">
          <h2 class="done-title">{doneTitle(job.items)}</h2>
        </div>
        {saved.length > 0 && (
          <p class="done-summary">
            {formatBytes(bytes)} as {job.format}
            {isArchive(job.packaging) ? ' in a .zip' : ''}
            {fullSize ? ', full resolution' : ''}, in
            <br />
            <b class="done-folder">Downloads / {job.folder.split('/').join(' / ')}</b>
          </p>
        )}
        {warnings.length > 0 && (
          <ul class="done-notices">
            {warnings.map((notice) => (
              <li key={notice.title}>
                <b>{notice.title}</b> {notice.detail}
              </li>
            ))}
          </ul>
        )}
      </main>
      <ActionBar>
        {saved.length > 0 && (
          <button type="button" class="action action-primary" onClick={showInFolder}>
            Show in folder
          </button>
        )}
        <button type="button" class="action" onClick={closeDownload}>
          Back to gallery
        </button>
      </ActionBar>
    </>
  );
}
