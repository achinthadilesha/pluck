import { useEffect, useState } from 'preact/hooks';
import type { FoundImage } from '../../shared/types.ts';
import { BackHeader } from '../components/BackHeader.tsx';
import { Comparison } from '../components/detail/Comparison.tsx';
import { Facts } from '../components/detail/Facts.tsx';
import { ZoomPreview } from '../components/detail/ZoomPreview.tsx';
import { FormatSwitch } from '../components/FormatSwitch.tsx';
import { ChevronLeftIcon, ChevronRightIcon } from '../components/icons.tsx';
import { startDownload } from '../state/download.ts';
import { visible } from '../state/gallery.ts';
import { copyImage, openInTab } from '../state/imageActions.ts';
import { goTo } from '../state/route.ts';
import { currentOptions, setFormat } from '../state/settings.ts';
import { images } from '../state/store.ts';
import './detail.css';

function Actions({ image }: { image: FoundImage }) {
  const [result, setResult] = useState<string>();

  const copy = () => {
    copyImage(image).then(
      () => setResult('Copied'),
      () => setResult('Couldn’t copy'),
    );
    setTimeout(() => setResult(undefined), 2000);
  };

  return (
    <div class="detail-actions">
      <button type="button" class="detail-action" onClick={copy}>
        {result ?? 'Copy image'}
      </button>
      <button type="button" class="detail-action" onClick={() => void openInTab(image)}>
        Open in new tab
      </button>
    </div>
  );
}

export function Detail({ id }: { id: string }) {
  // Prev and next follow the gallery; an image hidden by its filters stands alone.
  const listed = visible.value.some((image) => image.id === id)
    ? visible.value
    : images.value.filter((image) => image.id === id);
  const index = listed.findIndex((image) => image.id === id);
  const image = listed[index];
  const previous = listed[index - 1];
  const next = listed[index + 1];
  const { format } = currentOptions.value;

  useEffect(() => {
    if (!image) goTo({ name: 'gallery' });
  }, [image]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') goTo({ name: 'gallery' });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  if (!image) return null;
  const show = (target: FoundImage | undefined) => {
    if (target) goTo({ name: 'detail', id: target.id });
  };

  return (
    <>
      <BackHeader title={`Image ${index + 1} of ${listed.length}`} subtle>
        <button
          type="button"
          class="step-button"
          aria-label="Previous image"
          disabled={!previous}
          onClick={() => show(previous)}
        >
          <ChevronLeftIcon />
        </button>
        <button
          type="button"
          class="step-button"
          aria-label="Next image"
          disabled={!next}
          onClick={() => show(next)}
        >
          <ChevronRightIcon size={16} />
        </button>
      </BackHeader>
      <main class="detail-body">
        <ZoomPreview key={image.id} image={image} />
        <Comparison image={image} />
        <Facts key={`facts-${image.id}`} image={image} />
        <Actions key={`actions-${image.id}`} image={image} />
      </main>
      <footer class="detail-footer">
        <FormatSwitch value={format} onChange={setFormat} />
        <button
          type="button"
          class="detail-download"
          onClick={() => void startDownload([image], currentOptions.peek())}
        >
          {format === 'PDF' ? 'Save this image as PDF' : `Download this image as ${format}`}
        </button>
      </footer>
    </>
  );
}
