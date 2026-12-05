# Chrome Web Store listing — Pluck

## Name
Pluck — Hi-Res Image Downloader

## Short description (≤ 132 chars)
Download every image on a page at its original, full resolution. Save as PNG, JPEG or PDF, one by one or all at once.

## Detailed description
Pages show you thumbnails. Pluck finds the originals.

Open Pluck's side panel on any page and it lists every image — including lazy-loaded and CSS background images — then looks for the largest version that exists: the biggest srcset size, the full-size file behind a link, or the original on image CDNs like WordPress, Shopify, Cloudinary, Unsplash, Pinterest and more. Images that were upgraded are marked HD.

• Pick images, choose PNG, JPEG or PDF, and download
• Combine many images into one PDF at full resolution
• Save as separate files or one ZIP
• Name files your way: site, number, size, alt text, date
• Hover any image for a quick download button, or right-click → "Pluck original as"
• Keeps original quality: no re-compression when the format already matches
• Removes location and camera data from JPEG photos on request (PNG files are saved exactly as they are)

Private by design: everything runs on your computer. Pluck never uploads your images, keeps no history and has no analytics.

## Category
Photos (fallback: Productivity)

## Single purpose
Find images on the current web page at their highest available resolution and download the ones the user selects as PNG, JPEG or PDF.

## Permission justifications
| Permission | Why |
|---|---|
| sidePanel | Shows the image gallery next to the page. |
| activeTab | Scans the tab the user opened Pluck on. |
| scripting | Injects the image scanner into the current page. |
| downloads | Saves the images the user selects. |
| contextMenus | Adds "Pluck original as" to the right-click menu on images. |
| storage | Remembers the user's export settings. |
| offscreen | Converts images to PNG/JPEG/PDF when the side panel is closed. |
| Host permission `<all_urls>` | Shows the hover download button on images on any site and fetches the full-size image files the user chose to download, which are usually hosted on other domains. No page content is collected or sent anywhere. |

Remote code: **No.**

## Data use disclosures
Collects: **nothing** (tick none of the data categories).
Certify: not sold to third parties · not used for unrelated purposes · not used for creditworthiness.

## Privacy policy
Published by the website workflow as `<site address>/privacy.html` (source: `site/privacy.html`). Paste that URL into the store form. Summary:
> **Pluck privacy policy** — Effective December 2, 2026
> Pluck does not collect, store or transmit any personal data. All image detection, conversion and downloading happens locally in your browser. Image files are fetched directly from the websites that host them and saved to your device. Your settings are stored with Chrome's sync storage under your own Google account. Pluck contains no analytics or tracking and makes no requests to servers operated by the developer.
> Contact: apps@dilesha.com

## Assets
Generated from the real extension with `pnpm store-assets` (demo photos are drawn by the script, so nothing is licensed):
- Icon 128×128 (plus 16/32/48 in the build): `assets/icons/`
- Screenshots 1280×800 in `store/screenshots/`: gallery, export options (PDF), image detail, hover button, done
- Small promo tile 440×280: `store/promo-small-440x280.png`
- Still to do by hand: deploy the website (README → Website), then paste `<site address>/privacy.html` into the store form. Optional: marquee promo tile 1400×560.
