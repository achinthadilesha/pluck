// Builds the Chrome Web Store images from the real extension. Run: pnpm store-assets
// Needs a fresh `pnpm build` (dist/). Output: store/screenshots/*.png (1280x800) and
// store/promo-small-440x280.png. The demo photos are drawn here, so nothing is licensed.
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const outDir = join(root, 'store');
const shots = join(outDir, 'screenshots');
mkdirSync(shots, { recursive: true });

const work = mkdtempSync(join(tmpdir(), 'pluck-store-'));
const files = new Map(); // url path -> { type, body }

// --- 1. Demo photos --------------------------------------------------------------------

const SCENES = [
  ['Lake at dusk', ['#1d2b64', '#f8cdda'], '#ffe9a8', 0.62],
  ['Alpine morning', ['#2c5364', '#f6d365'], '#fff3c4', 0.55],
  ['Desert road', ['#7a3b1d', '#fda085'], '#fff1c1', 0.68],
  ['Harbour lights', ['#0f2027', '#4ca1af'], '#fdf5c9', 0.5],
  ['Pine ridge', ['#134e5e', '#71b280'], '#f4ffd1', 0.58],
  ['Coastal haze', ['#355c7d', '#f67280'], '#ffe3c0', 0.64],
  ['Quiet valley', ['#42275a', '#734b6d'], '#ffd9a0', 0.6],
  ['Salt flats', ['#3a6073', '#f2994a'], '#fff2c9', 0.7],
  ['Fjord at noon', ['#005c97', '#bdd4e7'], '#ffffff', 0.52],
  ['Orchard hills', ['#5b86e5', '#f9d29d'], '#fff7d6', 0.66],
  ['Night market', ['#0b0b2b', '#8e2de2'], '#ffe08a', 0.56],
  ['Rain on the bay', ['#2b5876', '#89a7c2'], '#e8f1ff', 0.6],
];

async function drawPhotos(browser) {
  const page = await browser.newPage();
  const out = await page.evaluate(
    async ({ scenes }) => {
      const make = (w, h, [sky, glow], sun, horizon, seed) => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const c = canvas.getContext('2d');
        let s = seed;
        const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
        const g = c.createLinearGradient(0, 0, 0, h * horizon);
        g.addColorStop(0, sky);
        g.addColorStop(1, glow);
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        const sx = w * (0.25 + rand() * 0.5);
        const sy = h * horizon * (0.45 + rand() * 0.3);
        const r = c.createRadialGradient(sx, sy, 0, sx, sy, h * 0.35);
        r.addColorStop(0, sun);
        r.addColorStop(0.18, sun);
        r.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = r;
        c.fillRect(0, 0, w, h);
        for (let layer = 0; layer < 4; layer++) {
          const base = h * (horizon - 0.12 + layer * 0.07);
          const amp = h * (0.2 - layer * 0.035);
          const shade = Math.round(70 - layer * 16);
          c.fillStyle = `rgb(${shade * 0.6}, ${shade * 0.8}, ${shade + 10})`;
          c.globalAlpha = 0.55 + layer * 0.15;
          c.beginPath();
          c.moveTo(0, h);
          for (let x = 0; x <= w; x += w / 60) {
            const y = base - amp * (Math.sin((x / w) * (3 + layer) + seed) * 0.5 + rand() * 0.5);
            c.lineTo(x, y);
          }
          c.lineTo(w, h);
          c.fill();
        }
        c.globalAlpha = 1;
        const water = c.createLinearGradient(0, h * horizon, 0, h);
        water.addColorStop(0, 'rgba(10,20,40,0.15)');
        water.addColorStop(1, 'rgba(5,10,25,0.55)');
        c.fillStyle = water;
        c.fillRect(0, h * horizon, w, h);
        return canvas;
      };
      const result = [];
      for (const [index, [name, colors, sun, horizon]] of scenes.entries()) {
        const sizes = { full: [1800, 1200], thumb: [480, 320] };
        const row = { name, full: '', thumb: '' };
        for (const [key, [w, h]] of Object.entries(sizes)) {
          const canvas = make(w, h, colors, sun, horizon, 7 + index * 13);
          row[key] = canvas.toDataURL('image/jpeg', key === 'full' ? 0.92 : 0.8).split(',')[1];
        }
        result.push(row);
      }
      return result;
    },
    { scenes: SCENES },
  );
  await page.close();
  return out;
}

function demoPage(photos) {
  const cards = photos
    .map(
      (photo, index) => `
      <figure>
        <a href="/photos/${index}-full.jpg"><img id="p${index}" src="/photos/${index}-thumb.jpg" alt="${photo.name}" width="256" height="171" /></a>
        <figcaption>${photo.name}</figcaption>
      </figure>`,
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Wanderlight — travel journal</title>
<style>
  body{margin:0;font:15px/1.5 system-ui,sans-serif;color:#1d2433;background:#f7f5f2}
  header{padding:28px 40px 8px}h1{margin:0;font-size:28px;letter-spacing:-.5px}
  header p{margin:4px 0 0;color:#5c6575}
  main{display:grid;grid-template-columns:repeat(3,256px);gap:28px 24px;padding:20px 40px 40px;justify-content:start}
  figure{margin:0}img{display:block;border-radius:6px;width:256px;height:171px;object-fit:cover}
  figcaption{margin-top:6px;font-size:13px;color:#5c6575}
</style></head><body data-ready>
<header><h1>Wanderlight</h1><p>Twelve places, one slow summer.</p></header>
<main>${cards}</main></body></html>`;
}

// --- 2. Server and browser -------------------------------------------------------------

function serve() {
  const server = createServer((request, response) => {
    const entry = files.get(new URL(request.url ?? '/', 'http://x').pathname);
    if (!entry) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': entry.type }).end(entry.body);
  });
  return new Promise((resolve) => server.listen(4174, 'localhost', () => resolve(server)));
}

const SITE = 'http://localhost:4174';
const SIDE = { width: 420, height: 800 };
const PAGE = { width: 860, height: 800 };

async function composite(context, name, pageShot, panelShot) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });
  const src = (buffer) => `data:image/png;base64,${buffer.toString('base64')}`;
  await page.setContent(
    `<body style="margin:0;display:flex;background:#fff"><img src="${src(pageShot)}" width="860" height="800"><img src="${src(panelShot)}" width="420" height="800" style="box-shadow:-1px 0 0 #d9dde3"></body>`,
  );
  await page.screenshot({ path: join(shots, name) });
  await page.close();
}

const photosRaw = await (async () => {
  const browser = await chromium.launch();
  const photos = await drawPhotos(browser);
  await browser.close();
  return photos;
})();

photosRaw.forEach((photo, index) => {
  files.set(`/photos/${index}-full.jpg`, {
    type: 'image/jpeg',
    body: Buffer.from(photo.full, 'base64'),
  });
  files.set(`/photos/${index}-thumb.jpg`, {
    type: 'image/jpeg',
    body: Buffer.from(photo.thumb, 'base64'),
  });
});
files.set('/', { type: 'text/html; charset=utf-8', body: demoPage(photosRaw) });

const server = await serve();
const profile = join(work, 'profile');
const downloads = join(work, 'downloads');
mkdirSync(join(profile, 'Default'), { recursive: true });
mkdirSync(downloads);
writeFileSync(
  join(profile, 'Default', 'Preferences'),
  JSON.stringify({ download: { default_directory: downloads, prompt_for_download: false } }),
);

const context = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
});

try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const extensionId = new URL(worker.url()).host;

  const site = await context.newPage();
  await site.setViewportSize(PAGE);
  await site.goto(`${SITE}/`);
  await site.locator('body[data-ready]').waitFor();
  await site.waitForLoadState('networkidle');
  const tabId = await worker.evaluate(
    async (target) => (await chrome.tabs.query({})).find((tab) => tab.url === target)?.id,
    `${SITE}/`,
  );
  const pageShot = await site.screenshot();

  const panel = await context.newPage();
  await panel.setViewportSize(SIDE);
  await panel.goto(`chrome-extension://${extensionId}/src/sidepanel/sidepanel.html?tabId=${tabId}`);
  await panel.locator('main[aria-busy="false"]').waitFor();
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');

  // 01 Gallery, six images picked.
  const cards = panel.getByRole('button', { name: /^Select \d/ });
  for (let index = 0; index < 6; index++) await cards.nth(index).click();
  await panel.evaluate(() => document.querySelectorAll('*').forEach((e) => (e.scrollTop = 0)));
  await composite(context, '01-gallery.png', pageShot, await panel.screenshot());

  // 02 Export options for a combined PDF.
  await panel.getByRole('button', { name: 'Select all visible' }).click();
  await panel.getByRole('radio', { name: 'PDF' }).first().click();
  await panel.getByRole('button', { name: 'Export options' }).click();
  await panel.locator('.export-cta').waitFor();
  await composite(context, '02-export-pdf.png', pageShot, await panel.screenshot());

  // 05 Done, after saving the PDF.
  await panel.locator('.export-cta').click();
  await panel.getByRole('heading', { name: /saved/ }).waitFor({ timeout: 60_000 });
  await panel.waitForTimeout(400);
  await composite(context, '05-done.png', pageShot, await panel.screenshot());

  // 03 Image detail.
  await panel.goto(`chrome-extension://${extensionId}/src/sidepanel/sidepanel.html?tabId=${tabId}`);
  await panel.locator('main[aria-busy="false"]').waitFor();
  await panel.getByRole('combobox', { name: 'Sort' }).selectOption('page');
  await panel.getByRole('button', { name: 'Preview image' }).first().click();
  await panel.waitForTimeout(1200);
  await composite(context, '03-detail.png', pageShot, await panel.screenshot());

  // 04 Hover button on the page, full width.
  const hoverPage = await context.newPage();
  await hoverPage.setViewportSize({ width: 1280, height: 800 });
  await hoverPage.goto(`${SITE}/`);
  await hoverPage.locator('body[data-ready]').waitFor();
  await hoverPage.waitForLoadState('networkidle');
  const box = await hoverPage.locator('#p1').boundingBox();
  await hoverPage.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await hoverPage.mouse.move(box.x + box.width / 2 + 2, box.y + box.height / 2 + 2);
  await hoverPage.waitForTimeout(800);
  await hoverPage.screenshot({ path: join(shots, '04-hover.png') });

  // Small promo tile.
  const font = (name) => readFileSync(join(root, 'assets', 'fonts', name)).toString('base64');
  const tile = await context.newPage();
  await tile.setViewportSize({ width: 440, height: 280 });
  const thumb = (i) => `data:image/jpeg;base64,${photosRaw[i].thumb}`;
  await tile.setContent(`<style>
    @font-face{font-family:SG;src:url(data:font/woff2;base64,${font('space-grotesk-latin-wght-normal.woff2')});font-weight:300 700}
    @font-face{font-family:IN;src:url(data:font/woff2;base64,${font('inter-latin-wght-normal.woff2')});font-weight:100 900}
    *{box-sizing:border-box}body{margin:0;width:440px;height:280px;background:#FB923C;color:#0E1116;font-family:IN;position:relative;overflow:hidden}
    .brand{position:absolute;left:28px;top:26px;display:flex;align-items:center;gap:10px;font:700 22px SG}
    h1{position:absolute;left:28px;top:84px;margin:0;width:230px;font:700 30px/1.1 SG;letter-spacing:-.5px}
    p{position:absolute;left:28px;bottom:26px;margin:0;font-size:13px;color:#3b1d08;width:220px}
    .stack{position:absolute;right:-18px;top:34px;width:190px}
    .stack div{position:relative;width:170px;height:113px;border-radius:10px;border:3px solid #fff;overflow:hidden;box-shadow:0 8px 20px rgba(0,0,0,.28);margin-bottom:-26px;background-size:cover}
    .stack div:nth-child(1){transform:rotate(5deg)}.stack div:nth-child(2){transform:rotate(-3deg) translateX(-26px)}.stack div:nth-child(3){transform:rotate(4deg)}
    .hd{position:absolute;left:8px;bottom:8px;background:#0E1116;color:#fff;font:700 10px IN;padding:3px 7px;border-radius:6px}
  </style>
  <div class="brand"><svg width="28" height="28" viewBox="0 0 28 28"><rect width="28" height="28" rx="8" fill="#0E1116"/><path d="M14 7v10m0 0l-4-4m4 4l4-4M9 21h10" stroke="#FB923C" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>Pluck</div>
  <h1>Every image, at original size.</h1>
  <p>Save as PNG, JPEG or PDF. Runs entirely on your computer.</p>
  <div class="stack">
    <div style="background-image:url(${thumb(0)})"><span class="hd">HD ↑</span></div>
    <div style="background-image:url(${thumb(2)})"><span class="hd">HD ↑</span></div>
    <div style="background-image:url(${thumb(8)})"><span class="hd">HD ↑</span></div>
  </div>`);
  await tile.evaluate(() => document.fonts.ready);
  await tile.screenshot({ path: join(outDir, 'promo-small-440x280.png') });
} finally {
  await context.close();
  server.close();
  rmSync(work, { recursive: true, force: true });
}
console.log('Wrote store/screenshots/*.png and store/promo-small-440x280.png');
