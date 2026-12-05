/* The sentence under "Shown on page → You'll download" on the detail screen. */
import type { FoundImage } from './types.ts';

const CDN_NAMES: Record<string, string> = {
  wordpress: 'WordPress',
  shopify: 'Shopify',
  cloudinary: 'Cloudinary',
  imgix: 'Imgix',
  twitter: 'X',
  pinterest: 'Pinterest',
  wikimedia: 'Wikimedia',
  google: 'Google',
  amazon: 'Amazon',
  reddit: 'Reddit',
  medium: 'Medium',
};

function source({ upgradedVia, upgradeFailed }: FoundImage): string {
  if (upgradedVia === 'srcset') return 'original found via srcset';
  if (upgradedVia === 'anchor-href') return 'original found via the linked file';
  if (upgradedVia === 'data-attr') return 'original found via a data attribute';
  if (upgradedVia?.startsWith('cdn:')) {
    const rule = upgradedVia.slice(4);
    return `original found via the ${CDN_NAMES[rule] ?? rule} rule`;
  }
  return upgradeFailed ? 'no larger version could be loaded' : 'largest version found';
}

/** "73× more pixels", or null when the download is no bigger than what the page shows. */
function gain({ natural, displayed }: FoundImage): string | null {
  const shown = displayed.w * displayed.h;
  if (shown === 0) return null;
  const times = (natural.w * natural.h) / shown;
  if (times < 1.15) return null;
  return `${times >= 9.95 ? Math.round(times) : times.toFixed(1)}× more pixels`;
}

export function upgradeSummary(image: FoundImage): string {
  const pixels = gain(image);
  const from = source(image);
  return pixels ? `${pixels} · ${from}` : from.charAt(0).toUpperCase() + from.slice(1);
}
