# Milestone prompts

Paste one per session. Run `/clear` between milestones. 🗺 = switch to plan mode first (Shift+Tab).

---

### M0 · Scaffold
```
Read CLAUDE.md and docs/HANDOFF.md. Do Milestone 0: scaffold the MV3 extension with Vite + @crxjs/vite-plugin, TypeScript strict, Preact, pnpm scripts listed in CLAUDE.md (dev, build, test, test:e2e, lint, typecheck, package), ESLint + Prettier, Vitest and Playwright configs.
Manifest per HANDOFF §3 (side panel opens on action click, options page in a tab, commands from §7).
Import src/styles/tokens.css, self-host Inter + Space Grotesk woff2 in /assets/fonts.
Build the side panel header exactly as in design/screens/Main.dc.html (logo mark, "Pluck", rescan + settings icon buttons).
Done when `pnpm build` passes and loading dist/ unpacked shows the styled header in the side panel. Tell me the exact steps to load it.
```

### M1 · Scanner + Gallery
```
Milestone 1 from docs/HANDOFF.md. Content-script scanner for <img>, <picture>, CSS backgrounds and inline SVG (no hi-res resolving yet, use rendered URLs). Stream items to the side panel via the typed messages in §4.
Build the Gallery exactly like design/screens/Main.dc.html: page row, 3 stat tiles, type filter chips with counts, min-size + sort selects, select-all row with duplicate count, 2-col responsive card grid (auto-fill minmax(150px,1fr)), sticky footer with selection count/size, PNG/JPEG/PDF switch and primary button whose label changes with the count and format.
Add tests/fixtures/gallery.html with 30 mixed images and an e2e test that checks filtering, sorting and selection totals.
```

### M2 · Hi-res resolvers 🗺
```
Milestone 2: implement the resolver chain in HANDOFF §5 exactly in that order — srcset/picture, wrapping anchor, data attributes, every CDN rewriter listed (one file each in src/content/resolvers/cdn/ with ≥3 URL fixture unit tests), other sources. Add verification (content-type check + createImageBitmap natural size), concurrency 6, 8s timeout, per-tab cache, dedup, MutationObserver lazy-load streaming.
Show the HD ↑ badge when upgradedVia is set. Build the Scanning state from design/screens/States.dc.html (left panel).
Plan first and list the resolver files you'll create before writing code.
```

### M3 · PNG/JPEG export + downloads
```
Milestone 3: export pipeline for PNG and JPEG per HANDOFF §6 (keep-original when the format matches, byte-level EXIF APP1 strip without re-encoding, transparent → background fill for JPEG), filename templating with all tokens + sanitization (unit-tested), chrome.downloads into Pluck/{site}/ with uniquify, 4 parallel, blob URL cleanup.
Build the Downloading and Done states from design/screens/States.dc.html, including Cancel and the amber "no larger version" notice.
```

### M4 · PDF + ZIP + Export options 🗺
```
Milestone 4: PDF via pdf-lib (embed JPEG bytes directly, PNG via embedPng, others converted first), page size fit/A4/Letter, margins none/small/normal, auto orientation, "All in one" vs "One per image". ZIP via fflate streaming, auto when count > zipThreshold.
Build the Export options route exactly like design/screens/ExportSheet.dc.html — the format-dependent section (JPEG quality / PNG note / PDF options), Save as, filename input with token chips and a live preview using the same filename function, toggles, "Remember these settings".
Unit-test the px→pt page sizing math.
```

### M5 · Detail, hover pill, context menu 🗺
```
Milestone 5: Image detail route from design/screens/Preview.dc.html (shown-on-page vs download size, pixel multiplier, upgrade source, metadata, copy URL, prev/next, per-image format + download).
In-page hover pill and right-click submenu from design/screens/InPage.dc.html: Shadow DOM overlay on images ≥200px, no layout shift, works when the side panel is closed via an offscreen document (reasons: BLOBS) reusing src/shared/encode.
Highlight page images that are selected in the panel (3px accent outline, removed on deselect/close).
```

### M6 · Options page
```
Milestone 6: options page from design/screens/Settings.dc.html, backed by chrome.storage.sync with the Settings type in HANDOFF §7. Auto-save, live-apply to open panels and content scripts. Wire the two keyboard commands. "Change shortcuts" opens chrome://extensions/shortcuts via chrome.tabs.create.
```

### M7 · Polish + ship
```
Milestone 7: add "Can't scan this page" (chrome://, Web Store, PDF viewer) and "No images found" states in the style of the Done panel. Full keyboard navigation in the grid (arrows, Space, Shift-click range, Ctrl/Cmd+A). Run an a11y pass and fix issues. Make a 200-image fixture and make sure the first card appears within 3s. Make `pnpm package` produce a Web Store–ready zip, and check the manifest against docs/STORE_LISTING.md.
```

---

### Handy one-offs
- Visual mismatch: drag in a screenshot → `This doesn't match design/screens/Main.dc.html — fix spacing and type to match exactly.`
- Site that fails to upgrade: `On <URL> the images aren't upgraded. Inspect the URL patterns, add a CDN resolver with tests.`
- Before committing: `Review the diff for this milestone against CLAUDE.md rules and list anything that breaks them.`
