/** Splits a CSS value at commas that are not inside quotes or parentheses. */
function splitTopLevel(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (char === ',' && depth === 0) {
      parts.push(value.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(value.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
}

const URL_PATTERN = /url\(\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|([^)'"]*?))\s*\)/;

function firstUrl(value: string): string | null {
  const match = URL_PATTERN.exec(value);
  const raw = match?.[1] ?? match?.[2] ?? match?.[3];
  return raw ? raw.replace(/\\(["'\\()])/g, '$1') : null;
}

/** The option an image-set() renders at this pixel ratio: the smallest that covers it. */
function pickFromImageSet(layer: string, pixelRatio: number): string | null {
  const inner = layer.slice(layer.indexOf('(') + 1, layer.lastIndexOf(')'));
  const options = splitTopLevel(inner)
    .map((option) => {
      const unit = /\s(\d*\.?\d+)(dppx|x|dpi)\b/.exec(option);
      const ratio = unit ? Number(unit[1]) / (unit[2] === 'dpi' ? 96 : 1) : 1;
      return { url: firstUrl(option), ratio };
    })
    .sort((a, b) => a.ratio - b.ratio);
  return (options.find((o) => o.ratio >= pixelRatio) ?? options.at(-1))?.url ?? null;
}

/** Image URLs in a computed `background-image` value, one per layer. Gradients are skipped. */
export function backgroundUrls(value: string, pixelRatio = 1): string[] {
  if (!value || value === 'none') return [];
  return splitTopLevel(value)
    .map((layer) => {
      if (/^(-webkit-)?image-set\(/i.test(layer)) return pickFromImageSet(layer, pixelRatio);
      return /^url\(/i.test(layer) ? firstUrl(layer) : null;
    })
    .filter((url): url is string => url !== null);
}
