/** An element or tree and everything inside it, in page order, including open shadow roots. */
export function walkElements(
  root: Document | ShadowRoot | Element,
  onShadowRoot?: (shadow: ShadowRoot) => void,
): Element[] {
  const elements: Element[] = [];
  const visit = (element: Element): void => {
    elements.push(element);
    if (element.shadowRoot) {
      onShadowRoot?.(element.shadowRoot);
      for (const inner of element.shadowRoot.querySelectorAll('*')) visit(inner);
    }
  };
  if (root instanceof Element) visit(root);
  for (const element of root.querySelectorAll('*')) visit(element);
  return elements;
}
