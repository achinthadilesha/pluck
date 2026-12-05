import { useEffect } from 'preact/hooks';
import { Header } from './components/Header.tsx';
import { Detail } from './routes/Detail.tsx';
import { Done } from './routes/Done.tsx';
import { Downloading } from './routes/Downloading.tsx';
import { Export } from './routes/Export.tsx';
import { Gallery } from './routes/Gallery.tsx';
import { Scanning } from './routes/Scanning.tsx';
import { CannotScan, NoImages } from './routes/States.tsx';
import { job } from './state/download.ts';
import { watchIntents } from './state/intents.ts';
import { route } from './state/route.ts';
import { initSettings } from './state/settings.ts';
import {
  rescanIfPageChanged,
  startScan,
  stopScan,
  watchScanSettings,
  watchSelection,
} from './state/scan.ts';
import { isIncluded } from './state/filters.ts';
import { images, settings, status } from './state/store.ts';
import { watchTab } from './state/tab.ts';
import './app.css';

export function App() {
  useEffect(() => {
    const unwatchSettings = initSettings();
    void startScan();
    const unwatchIntents = watchIntents();
    const unwatchSelection = watchSelection();
    const unwatchScanSettings = watchScanSettings();
    // The download screens stay put; closing them catches up with the tab.
    const unwatch = watchTab({
      onSwitch: () => {
        if (!job.peek()) void startScan();
      },
      onLoad: (url) => {
        if (!job.peek()) rescanIfPageChanged(url);
      },
    });
    return () => {
      unwatch();
      unwatchSettings();
      unwatchIntents();
      unwatchSelection();
      unwatchScanSettings();
      stopScan();
    };
  }, []);

  return <div class="app">{screen()}</div>;
}

function screen() {
  const download = job.value;
  if (download?.finished) return <Done job={download} />;
  if (download) return <Downloading job={download} />;
  if (status.value === 'scanning') return <Scanning />;
  const current = route.value;
  if (current.name === 'export') return <Export />;
  if (current.name === 'detail') return <Detail id={current.id} />;
  return (
    <>
      <Header
        onRescan={() => void startScan()}
        onOpenSettings={() => void chrome.runtime.openOptionsPage()}
      />
      {content()}
    </>
  );
}

/** What sits below the header: the gallery, or why there is none. */
function content() {
  if (status.value === 'unavailable') return <CannotScan />;
  const any = images.value.some((image) => isIncluded(image, settings.value));
  // Images that appear later replace the empty state by themselves.
  return any ? <Gallery /> : <NoImages />;
}
