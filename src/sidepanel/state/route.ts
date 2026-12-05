import { signal } from '@preact/signals';

/** Screens inside the gallery. Scanning and download screens take precedence over them. */
export type Route = { name: 'gallery' } | { name: 'export' } | { name: 'detail'; id: string };

export const route = signal<Route>({ name: 'gallery' });
/** The image whose detail was shown last, so the gallery can return to its card. */
export const previewed = signal('');

export function goTo(next: Route): void {
  if (next.name === 'detail') previewed.value = next.id;
  route.value = next;
}
