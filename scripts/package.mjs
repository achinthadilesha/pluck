// Zips dist/ into release/pluck-<version>.zip for the Chrome Web Store.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');

const manifest = JSON.parse(await readFile(join(dist, 'manifest.json'), 'utf8'));
const entries = await readdir(dist, { recursive: true, withFileTypes: true });

// The Web Store rejects remotely hosted code and code built from strings.
const FORBIDDEN = [/\beval\s*\(/, /\bnew Function\s*\(/, /<script[^>]+src=["']https?:/i];

const files = {};
for (const entry of entries) {
  if (!entry.isFile()) continue;
  const path = join(entry.parentPath, entry.name);
  const name = relative(dist, path).split(sep).join('/');
  // Dot files and folders (.vite/, .DS_Store) are build metadata, not extension files.
  if (name.split('/').some((part) => part.startsWith('.'))) continue;
  files[name] = new Uint8Array(await readFile(path));
}

// CRXJS also emits module copies of the injected scripts, which nothing loads.
const text = (name) => Buffer.from(files[name]).toString('utf8');
const sources = () => Object.keys(files).filter((name) => /\.(js|html|json)$/.test(name));
const unused = Object.keys(files).filter((name) => {
  if (!/^assets\/.*\.ts-.*\.js$/.test(name)) return false;
  const base = name.split('/').pop() ?? name;
  return !sources().some((other) => other !== name && text(other).includes(base));
});

for (const name of sources()) {
  for (const pattern of FORBIDDEN) {
    if (pattern.test(text(name))) throw new Error(`${name} contains forbidden code: ${pattern}`);
  }
}
if (manifest.web_accessible_resources) throw new Error('The manifest exposes files to websites');

// The SIL Open Font License must travel with the fonts we redistribute.
for (const name of await readdir(join(root, 'assets', 'fonts'))) {
  if (!name.startsWith('OFL-')) continue;
  files[`assets/fonts/${name}`] = new Uint8Array(
    await readFile(join(root, 'assets', 'fonts', name)),
  );
}

const packed = Object.fromEntries(Object.entries(files).filter(([name]) => !unused.includes(name)));
const output = join(root, 'release', `pluck-${manifest.version}.zip`);
await mkdir(join(root, 'release'), { recursive: true });
await writeFile(output, zipSync(packed, { level: 9 }));
console.log(`${relative(root, output)} (${Object.keys(packed).length} files)`);
