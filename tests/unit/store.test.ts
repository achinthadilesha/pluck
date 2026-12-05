import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import manifest from '../../src/manifest';

// docs/STORE_LISTING.md is what gets pasted into the Chrome Web Store form.
const listing = readFileSync(new URL('../../docs/STORE_LISTING.md', import.meta.url), 'utf8');
const m = manifest as Exclude<typeof manifest, Promise<unknown> | ((...args: never[]) => unknown)>;

describe('store listing', () => {
  it('justifies every permission the manifest asks for, and no other', () => {
    const table = listing.slice(listing.indexOf('## Permission justifications'));
    const listed = [...table.matchAll(/^\| ([A-Za-z`<>_ ]+?) \|/gm)]
      .map((match) => match[1] ?? '')
      .filter((name) => /^[a-zA-Z]+$/.test(name) && name !== 'Permission');

    expect(listed.sort()).toEqual([...(m.permissions ?? [])].sort());
    expect(table).toContain('Host permission `<all_urls>`');
    expect(m.host_permissions).toEqual(['<all_urls>']);
  });

  it('uses the listing’s name and short description', () => {
    expect(listing).toContain(`## Name\n${m.name}`);
    const short = /## Short description[^\n]*\n([^\n]+)/.exec(listing)?.[1];
    expect(short).toBe(m.description);
    expect(short?.length).toBeLessThanOrEqual(132);
  });

  it('declares no remote code, as the listing states', () => {
    expect(listing).toContain('Remote code: **No.**');
    expect(JSON.stringify(m)).not.toMatch(/https?:\/\//);
  });
});
