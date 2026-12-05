import { useEffect, useState } from 'preact/hooks';
import { LogoMark } from '../sidepanel/components/icons.tsx';
import { ExportDefaults } from './sections/ExportDefaults.tsx';
import { FindingImages } from './sections/FindingImages.tsx';
import { OnThePage } from './sections/OnThePage.tsx';
import { Shortcuts } from './sections/Shortcuts.tsx';
import { initOptions, loaded } from './state.ts';

const SECTIONS = [
  ['finding', 'Finding images'],
  ['export', 'Export defaults'],
  ['onpage', 'On the page'],
  ['shortcuts', 'Shortcuts'],
  ['privacy', 'Privacy'],
] as const;

function useHash(): string {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const update = () => setHash(location.hash);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return hash.slice(1) || SECTIONS[0][0];
}

export function App() {
  useEffect(initOptions, []);
  const section = useHash();

  return (
    <div class="options">
      <header class="options-header">
        <div class="options-brand">
          <LogoMark size={40} />
          <div>
            <h1 class="options-title">Pluck settings</h1>
            <div class="options-subtitle">Changes save automatically</div>
          </div>
        </div>
        <span class="version">Version {chrome.runtime.getManifest().version}</span>
      </header>
      <div class="options-columns">
        <nav class="options-nav" aria-label="Settings sections">
          {SECTIONS.map(([id, title]) => (
            <a key={id} href={`#${id}`} aria-current={section === id ? 'location' : undefined}>
              {title}
            </a>
          ))}
        </nav>
        {/* Hidden until the stored values are in, so no default flashes first. */}
        <main class="options-main" style={{ visibility: loaded.value ? 'visible' : 'hidden' }}>
          <FindingImages />
          <ExportDefaults />
          <OnThePage />
          <Shortcuts />
          <section id="privacy" class="card card-padded" aria-labelledby="privacy-title">
            <h2 id="privacy-title" class="card-heading">
              Privacy
            </h2>
            <p class="privacy-text">
              Everything happens on your computer. Pluck never uploads your images, keeps no history
              and has no analytics.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
