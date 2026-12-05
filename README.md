# Pluck — Hi-Res Image Downloader

A Chrome extension (Manifest V3) that finds every image on a page at the **highest resolution that exists**, not the thumbnail the page shows, and saves your selection as **PNG, JPEG or PDF**, as separate files or one ZIP.

- **Original resolution first.** Looks through `srcset`, `<picture>`, linked full-size files, lazy-load attributes and CDN size rules (WordPress, Shopify, Cloudinary, Unsplash/Imgix, Twitter/X, Pinterest, Wikimedia, Google, Amazon, Reddit, Medium). Upgraded images get an `HD ↑` badge.
- **No silent quality loss.** If the file already is the chosen format, the original bytes are saved. JPEGs go into PDFs without re-encoding. Optional metadata removal edits the file in place.
- **100% local.** No servers, no analytics, no remote code, no network requests except the images themselves. Fonts are bundled.
- **Where you use it:** a side panel (gallery, export options, image detail), a hover download button on images, a right-click menu, and an options page. Follows the system light or dark theme.

## Develop

Needs Node 22.12+ (or 24+), [pnpm](https://pnpm.io) 9 and Chrome 116+.

```bash
pnpm install
pnpm dev          # dev build with hot reload → load dist/ unpacked
pnpm build        # production build into dist/
```

Load it: `chrome://extensions` → turn on **Developer mode** → **Load unpacked** → choose `dist/`. Pin Pluck, open an image-heavy page and click the icon (or press `Alt+Shift+P`).

| Command | What it does |
|---|---|
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:e2e` | Builds, then runs Playwright with the unpacked extension against `tests/fixtures/*.html` (first time: `pnpm exec playwright install chromium`) |
| `pnpm lint` / `pnpm typecheck` | ESLint + Prettier check / TypeScript |
| `pnpm package` | Builds and zips `dist/` into `release/pluck-<version>.zip` for the Chrome Web Store |
| `pnpm site` | Builds the website into `site-dist/` (open `site-dist/index.html` to preview) |
| `pnpm store-assets` | Builds, then regenerates `store/` screenshots and the promo tile from the real extension |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, build, package and the e2e suite on every push and pull request.

## Stack

TypeScript (strict) · Vite + `@crxjs/vite-plugin` · Preact + `@preact/signals` · pdf-lib · fflate · Vitest · Playwright · pnpm.

## Project layout

```
src/
  background/   service worker, context menu, downloads, offscreen document control
  content/      scanner, resolvers (and cdn/ rules), hover button (Shadow DOM), page highlight
  offscreen/    encodes files when the side panel is closed
  sidepanel/    gallery, export options, image detail, scan/download states
  options/      options page
  shared/       types, typed messages, settings, filenames, encode/ (png, jpeg, pdf, zip, exif)
  styles/       tokens.css (+ tokens-dark.css), fonts, base
tests/          unit/ (Vitest), e2e/ (Playwright), fixtures/
design/         source markup of the designed screens
docs/           HANDOFF.md (full spec and build notes), STORE_LISTING.md, privacy-policy.md (pointer)
site/           product page and privacy policy for GitHub Pages
store/          generated Chrome Web Store images
```

`docs/HANDOFF.md` is the spec; its §11 lists where the build differs from it. Project rules for contributors and for Claude Code are in `CLAUDE.md`.

## Publishing

1. `pnpm package` → upload `release/pluck-<version>.zip`.
2. Copy and justifications: `docs/STORE_LISTING.md`. Images: `store/`.
3. Paste `<site address>/privacy.html` (see below) into the store form as the privacy policy URL.

## Website

`site/` holds the product page (`index.html`) and the privacy policy (`privacy.html`). It is plain HTML and CSS with no scripts, using the extension's own tokens, fonts and screenshots, so it follows the same orange theme in light and dark.

- Preview: `pnpm site`, then open `site-dist/index.html`.
- Deploy: `.github/workflows/pages.yml` publishes it to GitHub Pages on every push to `main` that touches the site or its assets. One-time setup: **Settings → Pages → Source: GitHub Actions**. The site is then at `https://<user>.github.io/<repo>/`.
- After the extension is listed, put the Chrome Web Store link in `site/site.config.json` (`storeUrl`; until then the button reads "Coming soon"). `repoUrl` adds a "Source code" link in the footer.
- Screenshots come from `pnpm store-assets`; rerun it after UI changes.

## License

[MIT](LICENSE). Bundled fonts (Inter, Space Grotesk) are under the SIL Open Font License; the licenses are in `assets/fonts/`.
