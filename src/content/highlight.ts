import tokens from '../styles/tokens.css?inline';

type Styled = Element & ElementCSSInlineStyle;
const PROPERTIES = ['outline', 'outline-offset'] as const;

/** The accent color, read from the design tokens (page elements cannot see our variables). */
const accent = /--accent:\s*([^;]+);/.exec(tokens)?.[1]?.trim() ?? 'Highlight';

/** True when a parent would clip an outline drawn outside the element. */
function isClipped(element: Element): boolean {
  const parent = element.parentElement;
  if (!parent || getComputedStyle(parent).overflow === 'visible') return false;
  const inner = element.getBoundingClientRect();
  const outer = parent.getBoundingClientRect();
  return inner.left - outer.left < 5 || inner.top - outer.top < 5;
}

/**
 * Outlines page elements. An outline takes no space, so the page's layout never moves, and
 * each element's own inline styles are put back afterwards.
 */
export function createHighlighter() {
  const original = new Map<Styled, [string, string][]>();

  const restore = (element: Styled) => {
    original.get(element)?.forEach(([value, priority], i) => {
      const property = PROPERTIES[i] as string;
      if (value) element.style.setProperty(property, value, priority);
      else element.style.removeProperty(property);
    });
    original.delete(element);
  };

  return {
    show(elements: readonly Element[]): void {
      const wanted = new Set(elements.filter((e): e is Styled => 'style' in e));
      for (const element of original.keys()) if (!wanted.has(element)) restore(element);
      for (const element of wanted) {
        if (original.has(element)) continue;
        original.set(
          element,
          PROPERTIES.map((property) => [
            element.style.getPropertyValue(property),
            element.style.getPropertyPriority(property),
          ]),
        );
        const offset = isClipped(element) ? '-3px' : '2px';
        element.style.setProperty('outline', `3px solid ${accent}`, 'important');
        element.style.setProperty('outline-offset', offset, 'important');
      }
    },
    clear(): void {
      for (const element of [...original.keys()]) restore(element);
    },
  };
}
