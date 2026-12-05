import { FilterChips } from '../components/FilterChips.tsx';
import { Footer } from '../components/Footer.tsx';
import { ImageGrid } from '../components/ImageGrid.tsx';
import { PageSummary } from '../components/PageSummary.tsx';
import { SelectBar } from '../components/SelectBar.tsx';
import { SortControls } from '../components/SortControls.tsx';

export function Gallery() {
  return (
    <>
      <PageSummary />
      <FilterChips />
      <SortControls />
      <SelectBar />
      <ImageGrid />
      <Footer />
    </>
  );
}
