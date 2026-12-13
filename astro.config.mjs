import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://achinthadilesha.github.io',
  base: '/pluck',
  // Writes privacy.html rather than privacy/index.html: the extension and the
  // Chrome Web Store listing link to those exact addresses.
  build: { format: 'file' },
  vite: {
    plugins: [tailwindcss({ optimize: false })],
    // Vite's default CSS minifier folds animation-timeline into the animation shorthand,
    // which browsers reject, silently switching off the scroll effects. esbuild keeps them apart.
    build: { cssMinify: 'esbuild' },
  },
});
