# Pluck — Hi-Res Image Downloader · Claude Code handoff

> Full product + engineering spec. `CLAUDE.md` in the repo root points here; milestone prompts are in `docs/PROMPTS.md`.
> Design source of truth: the markup in **`design/screens/*.dc.html`** (exact colors, spacing, copy) and the live canvas **https://claude.ai/artifact/XWwnAq3T7NyMutFf9CBUWE**. Match them exactly.

---

## 1. Product in one line

A Chrome extension that finds **every image on a page at the highest resolution that exists** (not the thumbnail the page shows) and saves the selection as **PNG, JPEG or PDF**, individually or zipped, with a clean side-panel UI.

### Non-negotiables
1. **Original resolution first.** Every image goes through the hi-res resolver chain (§5) before it is shown. The card shows the *resolved* dimensions; an `HD ↑` badge marks upgrades.
2. **No silent quality loss.** If the source already matches the chosen format and "Keep original" is on, save the original bytes. PDFs embed images at full resolution.
3. **100% local.** No servers, no analytics, no remote code. (Also required for Chrome Web Store review.)

---

## 2. Surfaces (map to artboards)

| # | Artboard | Surface | Notes |
|---|----------|---------|-------|
| 1 | Side panel — Gallery | `chrome.sidePanel` page `sidepanel.html` | Main UI. Opened by toolbar icon (`openPanelOnActionClick: true`). Must be responsive **320–600 px** wide: grid = `repeat(auto-fill, minmax(150px, 1fr))`. |
| 2 | Export options | Route inside side panel | Format cards, JPEG quality, PDF combine/page size/margins, Separate vs ZIP, filename pattern with token chips + live preview, keep-original + strip-metadata toggles, "Remember these settings". |
| 3 | Image detail | Route inside side panel | "Shown on page → You'll download" comparison, pixel multiplier, source of the upgrade (srcset / link / CDN rule), type, size, alt, URL + copy, prev/next, per-image download. |
| 4 | Scanning · Downloading · Done | Side panel states | Progressive scan with skeletons; per-file progress list with Cancel; done summary with "Show in folder" (`chrome.downloads.show`) and a warning for images that had no larger version. |
| 5 | In-page hover + context menu | Content script (Shadow DOM) + `chrome.contextMenus` | Hover pill on images ≥ 200 px: resolved dims + PNG/JPEG/PDF + download. Context menu: **Pluck original as › PNG / JPEG / PDF / Open in Pluck panel**. Page images selected in the panel get a 3 px accent outline. |
| 6 | Options page | `options.html` (`options_ui.open_in_tab: true`) | Finding images, Export defaults, On the page, Shortcuts, Privacy. Auto-saves to `chrome.storage.sync`. |
| 7 | Tokens & components | — | Source for `tokens.css` (§8). |

**Not yet designed — build in the same style:** "Can't scan this page" state (chrome://, Web Store, PDF viewer) and "No images found" state. Use the Done panel layout: icon circle, title, one sentence, one button.

---

## 3. Stack (decided)

- **Manifest V3**, TypeScript (strict), **Vite + `@crxjs/vite-plugin`**.
- **Preact** + `@preact/signals` for side panel and options (tiny bundle, React-like).
- **pdf-lib** for PDF, **fflate** for ZIP (faster + smaller than JSZip).
- **Vitest** for unit tests (resolvers, filename templating, PDF sizing), **Playwright** for e2e with the unpacked extension against local fixture pages.
- Self-host Inter + Space Grotesk as woff2 in `/assets/fonts` (no Google Fonts at runtime — CWS + privacy).
- pnpm, ESLint, Prettier.

```
src/
  manifest.ts
  background/        service-worker.ts, contextMenus.ts, downloads.ts, offscreen.ts
  content/           scanner.ts, resolvers/*.ts, overlay/ (Shadow DOM hover pill), highlight.ts
  offscreen/         offscreen.html, encode.ts         # used when the panel is closed
  sidepanel/         main.tsx, routes/{Gallery,Export,Detail,States}.tsx, components/*
  options/           main.tsx
  shared/            types.ts, messages.ts, settings.ts, filename.ts, encode/{png,jpeg,pdf,zip,exif}.ts
  styles/            tokens.css
tests/               unit/*.test.ts, e2e/*.spec.ts, fixtures/*.html
```

### Permissions
```json
"permissions": ["sidePanel", "activeTab", "scripting", "downloads", "contextMenus", "storage", "offscreen"],
"host_permissions": ["<all_urls>"]
```
`<all_urls>` is required (hover overlay on every page + fetching cross-origin image bytes without CORS). Write the CWS justification: *"Reads image URLs on the current page and downloads the user-selected images. No data leaves the device."*

---

## 4. Data model & messaging

```ts
type ImageSource = 'img' | 'picture' | 'srcset' | 'css-bg' | 'svg' | 'canvas' | 'video-poster' | 'link';
type UpgradeVia = 'srcset' | 'anchor-href' | 'data-attr' | `cdn:${string}` | null;

interface FoundImage {
  id: string;                 // hash of resolvedUrl
  pageUrl: string;            // URL as rendered on the page
  resolvedUrl: string;        // best URL after resolvers
  displayed: { w: number; h: number };   // rendered size
  natural: { w: number; h: number };     // decoded size of resolvedUrl
  upgradedVia: UpgradeVia;    // drives the HD ↑ badge + Detail screen copy
  mime: string;               // image/jpeg, image/png, image/webp, image/svg+xml, image/gif, image/avif
  bytes?: number;
  alt?: string;
  source: ImageSource;
  domIndex: number;           // for "Page order" sort + on-page highlight
}
```
Messages (typed union in `shared/messages.ts`): `SCAN_START`, `SCAN_PROGRESS {found, checked, total}`, `SCAN_ITEM FoundImage`, `SCAN_DONE`, `HIGHLIGHT {ids}`, `DOWNLOAD {ids, options}`, `DOWNLOAD_PROGRESS {id, pct, state}`, `DOWNLOAD_DONE {saved, fallbacks, folder}`.
Stream items to the panel as they resolve — never wait for the whole scan.

---

## 5. Hi-res resolver chain (the differentiator)

Run in the content script, per element, in this order. Collect candidates, then **verify** and keep the largest.

1. **`srcset` / `<picture><source>`** — parse all candidates (`w` and `x` descriptors), take the largest.
2. **Wrapping `<a href>`** that points to an image file (`.jpg|.jpeg|.png|.webp|.avif|.gif`) or a known "full size" pattern.
3. **Lazy/zoom data attributes**: `data-src`, `data-srcset`, `data-original`, `data-full`, `data-full-src`, `data-hires`, `data-zoom-image`, `data-large_image`, `data-lazy-src`, `data-orig-file`.
4. **CDN rewriters** — one file per CDN in `resolvers/cdn/`, each `{ test(url): boolean; upgrade(url): string[] }`, unit-tested with real URL fixtures:
   - WordPress: strip `-{w}x{h}` before extension; drop `?w=`, `?resize=`, `?fit=`.
   - Shopify: strip `_{w}x`, `_{w}x{h}`, `_crop_*` suffixes; drop `width=`.
   - Cloudinary: remove transformation segments (`w_`, `h_`, `c_`, `q_`, `f_`) after `/upload/`.
   - Imgix / Unsplash (`images.unsplash.com`): drop `w`, `h`, `fit`, `crop`, `dpr`; set `q=100`.
   - Twitter/X `pbs.twimg.com`: `name=orig`.
   - Pinterest: `/236x/`, `/474x/`, `/736x/` → `/originals/`.
   - Wikimedia: `/thumb/…/NNNpx-file` → original file path.
   - Google user content: size suffix `=s…`/`=w…-h…` → `=s0`.
   - Amazon: strip `._AC_…_` / `._SX…_` style modifiers.
   - Reddit: `preview.redd.it/…` → `i.redd.it/…` (drop query).
   - Medium: `/max/{n}/` → `/max/4096/`.
5. **Other sources**: CSS `background-image` (computed style, incl. `::before/::after`), inline `<svg>` (serialize), `<canvas>` (`toDataURL` if not tainted), `<video poster>`.

**Verification** (shared helper): fetch candidate (service worker for cross-origin; content script with `credentials: 'include'` when the image needs the page's cookies), check `content-type` starts with `image/`, decode with `createImageBitmap` to get natural size. Concurrency **6**, timeout **8 s**, per-URL cache for the tab session. If every candidate fails → keep the page URL, `upgradedVia: null` (that's the amber "No larger version" case on the Done screen).

**Dedup**: same `resolvedUrl` → one item ("Duplicates hidden · n" in the panel). Ignore images < `minSize` setting (default 300 px long edge), tracking pixels, and `data:` images under 2 KB.

**Lazy loading**: `MutationObserver` + `scroll` listener stream new images while the panel is open (tip on the Scanning screen).

---

## 6. Export pipeline

Encoding happens in the **side panel page** (has DOM, blob URLs, `chrome.downloads`). When the panel is closed (hover pill / context menu), the service worker spins up the **offscreen document** (`reasons: ['BLOBS']`) and runs the same `shared/encode/*` code.

| Target | Source = same format & keep-original ON | Otherwise |
|--------|------------------------------------------|-----------|
| PNG | save original bytes | `createImageBitmap` → `OffscreenCanvas` → `convertToBlob({type:'image/png'})` |
| JPEG | save original bytes (strip metadata if toggle on — remove the APP1 and APP13 segments byte-wise, keep only the rotation setting, **no re-encode**; see §11) | canvas, fill transparent pixels with chosen bg (white default), `quality = setting/100` |
| PDF | JPEG → `embedJpg` raw bytes (no re-encode); PNG → `embedPng` | WebP/AVIF/GIF/SVG → convert to PNG (or JPEG if > 25 MP to keep file size sane) then embed |

PDF rules: page size **Fit to image** = image px × 0.75 pt (1 px = 0.75 pt at 96 dpi); A4/Letter = scale-to-fit inside margins (None 0 / Small 18 pt / Normal 36 pt), auto orientation per image. "All in one PDF" vs "One PDF per image".

SVG → raster: draw at intrinsic size, scaled so the long edge is ≥ 2048 px.
Canvas limits: if w×h > 268 M px or either side > 32 767, downscale to the limit and flag it in the Done screen.

**Delivery**: Separate files via `chrome.downloads.download({ url: blobUrl, filename, conflictAction: 'uniquify' })`, max 4 parallel, revoke blob URLs after `onChanged` → `complete`. ZIP (fflate, streaming) when the user picks "One .zip" or count > `zipThreshold` (default 20); details in §11.

**Filenames**: template tokens `{site} {index} {width} {height} {original} {alt} {date}`; sanitize (`/\\?%*:|"<>`), trim to 120 chars, zero-pad index to 2+ digits, folder `Pluck/{site}/` under Downloads. Preview line in Export options must use the same function.

---

## 7. Settings (`chrome.storage.sync`)

```ts
interface Settings {
  alwaysOriginal: true; includeCssBackgrounds: true; includeIconsSvg: false; minSize: 300;
  defaultFormat: 'JPEG'; jpegQuality: 92; jpegBackground: '#FFFFFF';
  pdf: { combine: 'one' | 'each'; pageSize: 'fit' | 'a4' | 'letter'; margin: 'none' | 'small' | 'normal' };
  delivery: 'files' | 'zip'; zipThreshold: 20 | 10 | 0;
  filenamePattern: '{site}-{index}-{width}x{height}'; folderPattern: 'Pluck/{site}';
  keepOriginalWhenMatching: true; stripMetadata: true;
  hoverButton: true; contextMenu: true;
}
```
Commands: `_execute_action` → `Alt+Shift+P`, `download-all` → `Alt+Shift+D`.

---

## 8. Design tokens → `src/styles/tokens.css`

```css
:root {
  --accent: #FB923C; --on-accent: #0E1116; --accent-strong: #C2410C; --accent-soft: #FFEDD5; --accent-tint: #FFF7ED;
  --ink: #0E1116; --ink-2: #4A5260; --ink-3: #6B7280;
  --border: #E1E4E8; --divider: #EBEDF0; --surface: #F4F5F7; --bg: #FFFFFF; --bg-subtle: #FAFBFC;
  --success: #0E8A4F; --success-soft: #E6F4EC; --warning-text: #7A3E04; --warning-soft: #FFF6E8;
  --font-display: 'Space Grotesk', system-ui, sans-serif; --font-body: 'Inter', system-ui, sans-serif;
  --fs-display: 24px; --fs-title: 18px; --fs-button: 15px; --fs-body: 13px; --fs-caption: 11px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-5: 20px; --space-6: 24px;
  --radius-sm: 6px; --radius-md: 8px; --radius-lg: 12px; --radius-xl: 16px;
  --target-min: 40px; --target-primary: 48px;
  --shadow-seg: 0 1px 3px rgba(14,17,22,.15); --shadow-pop: 0 6px 20px rgba(14,17,22,.22);
}
```
Component specs: Primary button 48 px / radius 12 / 15 px 700. Segmented format switch: 4 px track on `--surface`, active pill white + `--shadow-seg`. Filter chip 32 px pill, active = ink fill. Image card: 2 px border (`--divider` → `--accent` when selected) **plus** filled check (state never by color alone), `HD ↑` badge ink fill, dims in tabular numbers.
Dark mode: not in the original designs. It is a token swap in `src/styles/tokens-dark.css` (see §11).

### Accessibility
Real `<button>`/`<input>`/`<label>` everywhere; format switches are `role="radiogroup"`; icon buttons have `aria-label`; grid supports arrow-key navigation + Space to toggle + Shift-click range select + Ctrl/Cmd+A; text contrast ≥ 4.5:1 (all tokens above pass on white); focus ring 2 px `--accent` offset 2.

---

## 9. Milestones (build in this order, each ends green)

| M | Scope | Done when |
|---|-------|-----------|
| 0 | Scaffold: Vite+CRXJS, manifest, tokens.css, fonts, side panel opens on icon click | `pnpm build` loads unpacked; empty panel styled per Artboard 1 header |
| 1 | Scanner (img, picture, css-bg, svg) + Gallery UI: stats, chips, min-size/sort, select all, cards, footer | Fixture page with 30 images lists all, filters/sorts correctly, selection count + size update |
| 2 | Resolver chain + verification + dedup + lazy-load streaming + Scanning state | Vitest: every CDN rewriter has ≥ 3 fixture URLs passing; e2e: srcset fixture shows largest candidate with `HD ↑` |
| 3 | PNG/JPEG export, keep-original, EXIF strip, filenames, downloads, Downloading + Done states | Downloads land in `Pluck/{site}/` with correct names/dims; cancel works; fallback warning shown |
| 4 | PDF (one/each, page sizes, margins) + ZIP + Export options route | 12 mixed-format images → one PDF with 12 full-res pages; ZIP auto-kicks in above threshold |
| 5 | Detail route; hover pill (Shadow DOM, no page CSS leakage); context menu; offscreen encoding; on-page highlight | Hover → PDF works with panel closed; overlay never shifts page layout |
| 6 | Options page + storage sync + shortcuts | All settings persist and change behavior live |
| 7 | Restricted/empty states, keyboard nav, a11y audit, perf (200-image page scans < 3 s to first card), CWS zip + listing copy | Lighthouse a11y on panel ≥ 95; `pnpm package` produces upload-ready zip |

---

## 10. Kickoff prompt for Claude Code

```
Read HANDOFF.md fully. We're building "Pluck", a Manifest V3 Chrome extension.
The UI is final and lives in the design canvas linked at the top — match spacing, type, colors and copy exactly; tokens are in §8.
Work milestone by milestone (§9). For each milestone: plan briefly, implement, write the tests listed, run them, then stop and summarize what changed before starting the next.
Use the stack in §3 without substitutions. Keep all processing local. Ask me before adding any dependency not listed.
Start with Milestone 0.
```

---

## 11. Where the build differs from, or adds to, this spec

Decisions made while building M0–M7. Where this section and an earlier one disagree, this section is what the code does.

**Metadata removal (§6)**
- JPEG: removes APP1 (EXIF, XMP) **and** APP13 (IPTC, plus any other Photoshop data in that block, such as clipping paths). The EXIF **rotation** is written back as a minimal EXIF segment, because without it many phone photos would save sideways. If a file's structure cannot be followed it is saved untouched and the Done screen says so.
- PNG saved as-is keeps its metadata; converted images have none. Removing XMP can drop HDR gain-map data from some phone photos.
- Format is decided from the file's bytes, not its URL or content type.

**Files and delivery**
- `{site}` is the host without `www.` (`unsplash.com`), in file names and in the folder.
- ZIP: files are stored uncompressed (they are already compressed). The classic format cannot exceed about 4 GB or 65,535 files. Name: `{site}-{date}.zip`. Above `zipThreshold` the zip is automatic, unless the user explicitly chooses "Separate files" on Export options.
- PDF: a JPEG is embedded as-is and its EXIF rotation is applied by the page placement (PDF readers ignore it). "Fit to image" adds the chosen margin around the image and caps the page at 14,400 pt. Other formats become PNG, or JPEG above 25 MP, and the Done screen says when that happens. A combined PDF is named by the file pattern with the first image's values; "One .zip" can also wrap it.
- Animated GIF/WebP/APNG converted to another format keep only their first frame, with a notice.

**Finding images (§5, §7)**
- `includeIconsSvg: false` hides SVGs whose longer side is under 128 px; larger SVGs are always listed.
- CDN rules only run on recognisable addresses (WordPress: `/wp-content/uploads/` or a wp.com host). Additions: Wikimedia's `thumb.wikimedia.org`, Medium's `resize:fit` form, Pinterest also tries `.png`, Imgix addresses with no size or quality parameters are left alone.
- A link wrapping more than one image is not used as a "full size" link.
- Each candidate gets 8 s and six reads run at once; successful reads are cached for as long as the page stays open. A failed upgrade is flagged as `upgradeFailed`, which drives the "no larger version" notice.
- Selected images hidden by a filter stay selected but are not counted or downloaded.

**Panel behavior**
- While Scanning, real cards replace the skeleton placeholders as images arrive; the gallery takes over when the first pass ends. Download screens stay put when the tab changes.
- The panel rescans on a tab switch or when the scanned page changes, not when only a frame loads.
- `Alt+Shift+D` opens the panel and downloads every visible image in the default format once the scan is done.
- "Can't scan this page" gives a reason: restricted page, local file, PDF viewer, or refused.

**On the page (§2 artboard 5)**
- The hover button appears on `<img>` elements at least 200 px on the longer and 100 px on the shorter side. Hover and right-click downloads always go through the offscreen document, which hands the file to the service worker to save. A failed right-click download shows `!` on the toolbar icon.
- The page script is a single classic script (`overlay.iife.ts`) declared in the manifest, and the build removes `web_accessible_resources`, so no extension file is visible to websites. The scanner is injected on demand with `chrome.scripting`.

**Code layout (§3)**
- Shared by panel, offscreen page and service worker: `shared/download/*` (naming, fetching, saving), `shared/encode/*` (including `pdf`, `pdfImage`, `zip`, `estimate`), `shared/exportOptions.ts`, `shared/settings.ts`, `shared/intents.ts`, `shared/ui/*`.
- Messages are in one typed union in `shared/messages.ts`. Their shapes differ from §4 where the offscreen document and the hover button needed more.

**Tokens (§8)**
- Dark theme: `tokens-dark.css` overrides the color tokens under `prefers-color-scheme: dark`, for the side panel and options page only. The in-page hover button and highlight use `tokens.css` alone, so they look the same on every site. `--on-accent` (near-black in both themes) is the text color on accent fills; `--bg` stays the text color on ink fills, which turn light in dark mode. Text pairs were checked for 4.5:1.
- Tokens were added as screens needed them. `--success-text` is a slightly darker green for text on white, because `--success` is 4.4:1 and the minimum is 4.5:1.

**Testing**
- Browser tests run against the built `dist/` in Chromium with a temporary profile and download folder, never the user's Downloads. The hover button lives in a closed shadow root, so tests read it through the DevTools protocol.
