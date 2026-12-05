// Assembles the GitHub Pages website into site-dist/ (or the folder given as the first argument).
// Run: pnpm site. It uses only Node, so the deploy workflow needs no install step.
//
// Fill in site/site.config.json once they exist:
//   storeUrl  the Chrome Web Store page. Empty: the button reads "Coming soon".
//   repoUrl   the source repository. Empty: the "Source code" link is left out.
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = process.argv[2] ? resolve(process.argv[2]) : join(root, 'site-dist');

// The output folder is emptied first, so it must not be the project or a folder holding it.
const fromOut = relative(out, root);
if (!fromOut.startsWith('..') && !isAbsolute(fromOut)) {
  throw new Error(`Refusing to empty ${out}: it is, or contains, the project folder.`);
}
const at = (...parts) => join(root, ...parts);

const config = JSON.parse(await readFile(at('site', 'site.config.json'), 'utf8'));
const storeUrl = String(config.storeUrl ?? '').trim();
const repoUrl = String(config.repoUrl ?? '').trim();
for (const [name, url] of [
  ['storeUrl', storeUrl],
  ['repoUrl', repoUrl],
]) {
  if (url && !/^https:\/\//.test(url))
    throw new Error(`site.config.json: ${name} must be https://`);
}

const escapeAttribute = (value) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

/** Fills the <!--store--> and <!--repo--> blocks, or swaps in / removes them when unset. */
function fill(html) {
  const block = (name) => new RegExp(`<!--${name}-->([\\s\\S]*?)<!--/${name}-->`, 'g');
  return html
    .replace(block('store'), (_, inner) =>
      storeUrl
        ? inner.replaceAll('{{STORE_URL}}', escapeAttribute(storeUrl))
        : '<span class="btn btn-disabled">Coming soon to the Chrome Web Store</span>',
    )
    .replace(block('repo'), (_, inner) =>
      repoUrl ? inner.replaceAll('{{REPO_URL}}', escapeAttribute(repoUrl)) : '',
    );
}

await rm(out, { recursive: true, force: true });
await mkdir(join(out, 'screenshots'), { recursive: true });
await mkdir(join(out, 'fonts'), { recursive: true });

for (const name of ['index.html', 'privacy.html']) {
  await writeFile(join(out, name), fill(await readFile(at('site', name), 'utf8')));
}
await copyFile(at('site', 'site.css'), join(out, 'site.css'));
// The extension's own tokens keep the site on the same colors, light and dark.
await copyFile(at('src', 'styles', 'tokens.css'), join(out, 'tokens.css'));
await copyFile(at('src', 'styles', 'tokens-dark.css'), join(out, 'tokens-dark.css'));
await copyFile(at('assets', 'icons', 'icon-48.png'), join(out, 'icon-48.png'));

// Self-hosted fonts, with the paths rewritten for this folder (no Google Fonts).
const fonts = await readFile(at('src', 'styles', 'fonts.css'), 'utf8');
await writeFile(join(out, 'fonts.css'), fonts.replaceAll('../../assets/fonts/', 'fonts/'));
for (const name of await readdir(at('assets', 'fonts'))) {
  await copyFile(at('assets', 'fonts', name), join(out, 'fonts', name));
}

for (const name of await readdir(at('store', 'screenshots'))) {
  if (name.endsWith('.png'))
    await copyFile(at('store', 'screenshots', name), join(out, 'screenshots', name));
}

// Pages would otherwise run the files through Jekyll.
await writeFile(join(out, '.nojekyll'), '');
console.log(`Website written to ${out}`);
