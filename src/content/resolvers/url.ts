const LOADABLE = /^(https?|data|blob|file):/i;

export function isLoadable(url: string): boolean {
  return LOADABLE.test(url);
}

/** Resolves a page value against its base. Returns null for anything an image cannot load. */
export function toAbsolute(value: string, base: string): string | null {
  try {
    const url = new URL(value.trim(), base).href;
    return isLoadable(url) ? url : null;
  } catch {
    return null;
  }
}

/** Parses an http(s) URL, for rules that depend on its host or path. */
export function parseWebUrl(url: string): URL | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed : null;
  } catch {
    return null;
  }
}

/** True when the host is the domain itself or one of its subdomains. */
export function onDomain(url: URL, domain: string): boolean {
  return url.hostname === domain || url.hostname.endsWith(`.${domain}`);
}

/**
 * Removes query parameters without re-encoding the rest, so signed and unusual query
 * strings stay byte for byte as the site wrote them.
 */
export function withoutParams(url: URL, names: readonly string[]): URL {
  const kept = url.search
    .slice(1)
    .split('&')
    .filter((pair) => pair && !names.includes(pair.split('=')[0] ?? ''));
  const result = new URL(url.href);
  result.search = kept.join('&');
  return result;
}
