// Screenshots are imported so Astro can resize them and serve modern formats.
import type { ImageMetadata } from 'astro';

const all = import.meta.glob<{ default: ImageMetadata }>('../assets/shots/*.png', { eager: true });

export function shot(name: string): ImageMetadata {
  const found = all[`../assets/shots/${name}.png`];
  if (!found) throw new Error(`Missing screenshot: ${name}`);
  return found.default;
}
