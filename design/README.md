# Design

Live canvas (view, click through, comment): https://claude.ai/artifact/XWwnAq3T7NyMutFf9CBUWE

The `.dc.html` files in `screens/` are the source of each screen. They're HTML with inline styles plus a small logic class at the bottom. **Read them for exact values and copy**; they don't run on their own (they need the canvas runtime). Rebuild them as Preact components using `src/styles/tokens.css`.

| File | Screen | Build in |
|---|---|---|
| `Main.dc.html` | Side panel: Gallery (interactive: selection, chips, format switch) | M0 header, M1 |
| `ExportSheet.dc.html` | Export options (format-dependent sections) | M4 |
| `Preview.dc.html` | Image detail | M5 |
| `States.dc.html` | Scanning · Downloading · Done (three 400 px panels side by side) | M2, M3 |
| `InPage.dc.html` | Hover pill + right-click submenu on a page | M5 |
| `Settings.dc.html` | Options page (fluid, max-width 1080) | M6 |
| `Tokens.dc.html` | Colors, type scale, spacing, components | M0 |

Reading tips
- `{{name}}` placeholders come from `renderVals()` at the bottom of the file. It shows the state logic (e.g. how the CTA label changes with count and format).
- `<sc-for>` = a list map, `<sc-if>` = conditional render.
- Thumbnail colors are placeholders for real images.
- Fonts load from Google Fonts in the mockups only. The extension must self-host them.

Optional: export PNGs of each artboard from the canvas (Share › Export) into `design/png/` so Claude Code can compare screenshots visually.
