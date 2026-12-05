import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
let out = '';
const page = (name: string) => readFileSync(join(out, name), 'utf8');

beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), 'pluck-site-'));
  execFileSync('node', [join(root, 'scripts', 'build-site.mjs'), out], { cwd: root });
});
afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('website', () => {
  it('has every file the pages and stylesheets point to', () => {
    const missing: string[] = [];
    for (const name of ['index.html', 'privacy.html', 'fonts.css']) {
      const text = page(name);
      const refs = [...text.matchAll(/(?:href|src)="([^"#?]+)|url\('([^']+)'\)/g)].map(
        (match) => match[1] ?? match[2] ?? '',
      );
      for (const ref of refs) {
        if (/^(https?:|mailto:)/.test(ref) || ref === './') continue;
        if (!existsSync(join(out, dirname(name), ref))) missing.push(`${name}: ${ref}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('loads nothing from other websites', () => {
    for (const name of ['index.html', 'privacy.html', 'site.css', 'fonts.css']) {
      expect(page(name), name).not.toMatch(/(src|href)="https?:|url\(['"]?https?:/);
    }
    expect(page('index.html')).not.toMatch(/<script/i);
  });

  it('shows a "coming soon" button and no source link until the URLs are set', () => {
    const home = page('index.html');
    expect(home).not.toContain('{{');
    expect(home).toContain('Coming soon to the Chrome Web Store');
    expect(home).not.toContain('Source code');
  });

  it('gives the privacy policy page a contact and the permission list', () => {
    const policy = page('privacy.html');
    expect(policy).toContain('apps@dilesha.com');
    const manifest = readFileSync(join(root, 'src', 'manifest.ts'), 'utf8');
    const permissions = /permissions:\s*\[([^\]]+)\]/.exec(manifest)?.[1] ?? '';
    for (const name of permissions.match(/'(\w+)'/g) ?? []) {
      expect(policy, name).toContain(`<code>${name.replaceAll("'", '')}</code>`);
    }
  });
});
