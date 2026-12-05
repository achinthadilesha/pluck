import { useEffect, useState } from 'preact/hooks';
import { formatShortcut } from '../values.ts';

const COMMANDS = [
  ['_execute_action', 'Open Pluck panel'],
  ['download-all', 'Download all visible in default format'],
] as const;

/** The keys actually assigned, which Chrome lets the user change. */
function useShortcuts(): Record<string, string> {
  const [shortcuts, setShortcuts] = useState<Record<string, string>>({});
  useEffect(() => {
    const read = async () => {
      const all = await chrome.commands.getAll();
      setShortcuts(
        Object.fromEntries(all.map((command) => [command.name ?? '', command.shortcut ?? ''])),
      );
    };
    void read();
    // They are edited in another tab.
    window.addEventListener('focus', read);
    return () => window.removeEventListener('focus', read);
  }, []);
  return shortcuts;
}

export function Shortcuts() {
  const shortcuts = useShortcuts();

  return (
    <section id="shortcuts" class="card card-padded" aria-labelledby="shortcuts-title">
      <h2 id="shortcuts-title" class="card-heading">
        Shortcuts
      </h2>
      {COMMANDS.map(([name, label]) => (
        <div key={name} class="shortcut">
          <span>{label}</span>
          <kbd>{formatShortcut(shortcuts[name])}</kbd>
        </div>
      ))}
      <button
        type="button"
        class="change-shortcuts"
        onClick={() => void chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })}
      >
        Change shortcuts
      </button>
    </section>
  );
}
