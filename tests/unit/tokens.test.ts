import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name: string) =>
  readFileSync(new URL(`../../src/styles/${name}`, import.meta.url), 'utf8');

/** `--name: value;` pairs found in a stylesheet. */
function tokens(css: string): Map<string, string> {
  return new Map(
    [...css.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1] ?? '', match[2] ?? '']),
  );
}

const light = tokens(read('tokens.css'));
const dark = tokens(read('tokens-dark.css'));

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [high = 0, low = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

describe('dark theme tokens', () => {
  it('only overrides tokens that exist in the light theme', () => {
    const unknown = [...dark.keys()].filter((name) => !light.has(name));
    expect(unknown).toEqual([]);
  });

  it('keeps text readable (4.5:1) on every surface it is used on', () => {
    const get = (name: string) => dark.get(name) ?? light.get(name) ?? '';
    const pairs = [
      ['--ink', '--bg'],
      ['--ink', '--surface'],
      ['--ink-2', '--bg'],
      ['--ink-2', '--surface'],
      ['--ink-3', '--bg'],
      ['--ink-3', '--surface'],
      ['--ink-3', '--bg-subtle'],
      ['--accent', '--bg'],
      ['--accent-strong', '--bg'],
      ['--accent-strong', '--accent-soft'],
      ['--accent-strong', '--accent-tint'],
      ['--on-accent', '--accent'], // text on the primary button
      ['--on-accent', '--accent-hover'],
      ['--bg', '--ink'], // text on the HD badge and active chip
      ['--success-text', '--bg'],
      ['--success-text', '--success-soft'],
      ['--warning-text', '--warning-soft'],
    ] as const;
    for (const [text, surface] of pairs) {
      expect(contrast(get(text), get(surface)), `${text} on ${surface}`).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });
});

describe('light theme tokens', () => {
  it('keeps orange text and the text on orange fills readable (4.5:1)', () => {
    const pairs = [
      ['--accent-strong', '--bg'], // small orange text, borders and focus ring
      ['--accent-strong', '--accent-soft'],
      ['--accent-strong', '--accent-tint'],
      ['--on-accent', '--accent'], // text on the primary button
      ['--on-accent', '--accent-hover'],
      ['--bg', '--ink'], // text on the HD badge and active chip
      ['--success-text', '--bg'],
      ['--warning-text', '--warning-soft'],
    ] as const;
    for (const [text, surface] of pairs) {
      const ratio = contrast(light.get(text) ?? '', light.get(surface) ?? '');
      expect(ratio, `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
