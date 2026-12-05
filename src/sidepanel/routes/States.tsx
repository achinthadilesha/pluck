/* "Can't scan this page" and "No images found", in the style of the Done screen. */
import type { ComponentChildren } from 'preact';
import { ActionBar } from '../components/ActionBar.tsx';
import { BlockedIcon, PictureIcon } from '../components/icons.tsx';
import { startScan } from '../state/scan.ts';
import { unavailable } from '../state/store.ts';
import type { Unavailable } from '../state/store.ts';
import './states.css';

interface StateScreenProps {
  tone: 'warning' | 'neutral';
  icon: ComponentChildren;
  title: string;
  message: string;
  action: string;
}

function StateScreen({ tone, icon, title, message, action }: StateScreenProps) {
  return (
    <>
      <main class="state">
        <span class={`state-icon state-icon-${tone}`}>{icon}</span>
        <div class="state-text" role="status">
          <h2 class="state-title">{title}</h2>
          <p class="state-message">{message}</p>
        </div>
      </main>
      <ActionBar>
        <button type="button" class="action action-primary" onClick={() => void startScan()}>
          {action}
        </button>
      </ActionBar>
    </>
  );
}

const REASONS: Record<Unavailable, string> = {
  restricted: 'Chrome doesn’t let extensions read this page. Open a website and try again.',
  file: 'To scan local files, turn on “Allow access to file URLs” in Pluck’s extension details.',
  pdf: 'Pluck can’t read the images inside Chrome’s PDF viewer.',
  refused: 'The page didn’t let Pluck in. Reload it and try again.',
};

export function CannotScan() {
  return (
    <StateScreen
      tone="warning"
      icon={<BlockedIcon />}
      title="Can’t scan this page"
      message={REASONS[unavailable.value]}
      action="Try again"
    />
  );
}

export function NoImages() {
  return (
    <StateScreen
      tone="neutral"
      icon={<PictureIcon />}
      title="No images found"
      message="Scroll the page to load more, or scan it again."
      action="Rescan page"
    />
  );
}
