import { useEffect, useRef, useState } from 'preact/hooks';
import { gridKeyTarget } from '../../shared/ui/radio.ts';
import { selectAllVisible, selected, toggleImage, visible } from '../state/gallery.ts';
import { goTo, previewed } from '../state/route.ts';
import { ImageCard } from './ImageCard.tsx';
import './image-grid.css';

/** Typing fields keep Ctrl/Cmd+A for their own text. */
const isTextField = (target: EventTarget | null) =>
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLInputElement && target.type === 'text');

function useSelectAllShortcut(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'a' || !(event.ctrlKey || event.metaKey)) return;
      if (event.shiftKey || event.altKey || isTextField(event.target)) return;
      event.preventDefault();
      selectAllVisible();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}

const toggleOf = (item: Element | null | undefined) =>
  item?.querySelector<HTMLButtonElement>('.card-toggle');

export function ImageGrid() {
  const shown = visible.value;
  const list = useRef<HTMLUListElement>(null);
  const [focused, setFocused] = useState(() => previewed.peek());
  const active = shown.some((image) => image.id === focused) ? focused : shown[0]?.id;
  useSelectAllShortcut();

  const cardAt = (id: string) => list.current?.querySelector(`[data-id="${CSS.escape(id)}"]`);

  // Coming back from an image's detail returns focus (and the scroll position) to its card.
  useEffect(() => {
    const id = previewed.peek();
    if (!id) return;
    toggleOf(cardAt(id))?.focus();
    previewed.value = '';
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    if (!list.current || event.ctrlKey || event.metaKey || event.altKey) return;
    const from = (event.target as Element).closest('li')?.getAttribute('data-id');
    const index = shown.findIndex((image) => image.id === from);
    if (index === -1) return;
    const columns = getComputedStyle(list.current).gridTemplateColumns.split(' ').length;
    const target = gridKeyTarget(event.key, index, shown.length, columns);
    const next = target === null ? undefined : shown[target];
    if (!next) return;
    event.preventDefault();
    setFocused(next.id);
    toggleOf(cardAt(next.id))?.focus();
  };

  return (
    <main class="gallery-scroll" aria-busy="false">
      {/* Always in the DOM, so screen readers announce changes to it. */}
      <p class="gallery-note" role="status">
        {shown.length === 0 ? 'No images match these filters.' : ''}
      </p>
      {shown.length > 0 && (
        <ul
          ref={list}
          class="grid"
          aria-label="Images"
          onKeyDown={onKeyDown}
          onFocusIn={(event) => {
            const id = (event.target as Element).closest('li')?.getAttribute('data-id');
            if (id) setFocused(id);
          }}
        >
          {shown.map((image) => (
            <ImageCard
              key={image.id}
              image={image}
              selected={selected.value.has(image.id)}
              tabbable={image.id === active}
              onToggle={(extend) => toggleImage(image.id, extend)}
              onPreview={() => goTo({ name: 'detail', id: image.id })}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
