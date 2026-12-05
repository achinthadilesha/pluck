import './header.css';
import { LogoMark, RescanIcon, SettingsIcon } from './icons.tsx';

interface HeaderProps {
  /** The buttons appear when both are given; the Scanning screen has none. */
  onRescan?: () => void;
  onOpenSettings?: () => void;
}

export function Header({ onRescan, onOpenSettings }: HeaderProps) {
  const hasActions = Boolean(onRescan && onOpenSettings);

  return (
    <header class={hasActions ? 'header' : 'header header-plain'}>
      <div class="header-brand">
        <LogoMark />
        <h1 class="header-title">Pluck</h1>
      </div>
      {onRescan && onOpenSettings && (
        <div class="header-actions">
          <button type="button" class="header-button" aria-label="Rescan page" onClick={onRescan}>
            <RescanIcon />
          </button>
          <button
            type="button"
            class="header-button"
            aria-label="Settings"
            onClick={onOpenSettings}
          >
            <SettingsIcon />
          </button>
        </div>
      )}
    </header>
  );
}
