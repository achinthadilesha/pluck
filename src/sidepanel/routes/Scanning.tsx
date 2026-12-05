import { Header } from '../components/Header.tsx';
import { ScanGrid } from '../components/ScanGrid.tsx';
import { ScanProgress } from '../components/ScanProgress.tsx';
import './scanning.css';

export function Scanning() {
  return (
    <>
      <Header />
      <ScanProgress />
      <ScanGrid />
      <p class="scan-tip">Tip: scroll the page — lazy-loaded images are added automatically.</p>
    </>
  );
}
