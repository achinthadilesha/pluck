import { walkElements } from './collect/walk.ts';
import { DATA_ATTRIBUTES } from './resolvers/dataAttrs.ts';

const BATCH_MS = 300;
/** A class change can restyle everything inside; look inside only when that is cheap. */
const MAX_RESTYLED = 300;
const ATTRIBUTES = ['src', 'srcset', 'style', 'class', 'poster', 'href', ...DATA_ATTRIBUTES];

/**
 * Reports elements that may show a new image: added or changed nodes, finished loads and,
 * after scrolling, the page's images. Batched so busy pages are looked at a few times a second.
 */
export function watchPage(onChange: (elements: Element[]) => void, signal: AbortSignal) {
  const changed = new Set<Element>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let scrolled = false;

  const flush = () => {
    timer = undefined;
    if (scrolled) {
      for (const element of document.querySelectorAll('img, video')) changed.add(element);
      scrolled = false;
    }
    const elements = [...changed].filter((element) => element.isConnected);
    changed.clear();
    if (elements.length > 0) onChange(elements);
  };
  const schedule = () => {
    if (!signal.aborted) timer ??= setTimeout(flush, BATCH_MS);
  };

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          for (const element of walkElements(node, observe)) changed.add(element);
        }
        continue;
      }
      const target = mutation.target as Element;
      changed.add(target);
      if (target instanceof HTMLSourceElement) {
        const img = target.parentElement?.querySelector('img');
        if (img) changed.add(img);
      }
      if (mutation.attributeName === 'class' || mutation.attributeName === 'href') {
        const inside = target.querySelectorAll('*');
        if (inside.length <= MAX_RESTYLED) for (const element of inside) changed.add(element);
      }
    }
    schedule();
  });

  function observe(root: Node): void {
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ATTRIBUTES,
    });
  }

  // Neither event bubbles to the document, so both are caught on the way down.
  const options = { capture: true, passive: true, signal };
  document.addEventListener(
    'load',
    (event) => {
      if (event.target instanceof HTMLImageElement) {
        changed.add(event.target);
        schedule();
      }
    },
    options,
  );
  document.addEventListener(
    'scroll',
    () => {
      scrolled = true;
      schedule();
    },
    options,
  );
  signal.addEventListener('abort', () => {
    observer.disconnect();
    clearTimeout(timer);
  });

  return { observe };
}
