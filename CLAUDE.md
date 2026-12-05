# Pluck — Chrome extension (MV3)

Finds every image on a page at the **highest resolution that exists** and saves the selection as PNG, JPEG or PDF (separate files or ZIP). Main UI is a Chrome **side panel**.

## Read first
- `docs/HANDOFF.md`: the full spec. Follow it; don't redesign or swap the stack.
- `design/screens/*.dc.html`: exact UI markup (colors, spacing, copy). Translate to Preact components; do not import these files or their `support.js` runtime.
- `src/styles/tokens.css`: use these CSS variables, never hard-coded hex values in components.

## Stack (fixed)
TypeScript strict · Vite + @crxjs/vite-plugin · Preact + @preact/signals · pdf-lib · fflate · Vitest · Playwright · pnpm.
Ask before adding any other dependency.

## Commands
- `pnpm dev`: dev build with HMR → load `dist/` unpacked
- `pnpm build`: production build
- `pnpm test`: Vitest unit tests
- `pnpm test:e2e`: Playwright with the unpacked extension against `tests/fixtures/*.html`
- `pnpm lint` / `pnpm typecheck`
- `pnpm package`: zip `dist/` for the Chrome Web Store

## Rules
- Work one milestone at a time (HANDOFF §9). Finish with tests green + `pnpm build` passing, then stop and summarize.
- Everything runs locally: no network calls except fetching the images themselves, no analytics, no remote code, no Google Fonts at runtime (self-host woff2).
- Never lower image quality silently: keep original bytes when the format already matches; embed JPEGs in PDFs without re-encoding.
- Every CDN resolver in `src/content/resolvers/cdn/` gets a unit test with ≥ 3 real-looking URL fixtures.
- Content-script UI lives in a Shadow DOM and must never shift page layout.
- Accessibility: real buttons/inputs, `aria-label` on icon buttons, radiogroups for format switches, 4.5:1 contrast, visible focus ring.
- Messages between contexts go through the typed union in `src/shared/messages.ts`.
- Keep files small and named by feature; no `any`.
