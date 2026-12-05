export type ImageSource =
  'img' | 'picture' | 'srcset' | 'css-bg' | 'svg' | 'canvas' | 'video-poster' | 'link';

export type UpgradeVia = 'srcset' | 'anchor-href' | 'data-attr' | `cdn:${string}` | null;

export interface Size {
  w: number;
  h: number;
}

export interface FoundImage {
  /** Hash of resolvedUrl. */
  id: string;
  /** Image URL as rendered on the page. */
  pageUrl: string;
  /** Best URL after resolvers. */
  resolvedUrl: string;
  /** Rendered size. */
  displayed: Size;
  /** Decoded size of resolvedUrl. */
  natural: Size;
  /** Drives the HD ↑ badge and the Detail screen copy. */
  upgradedVia: UpgradeVia;
  /** Larger versions were named but none could be read: the "No larger version" case. */
  upgradeFailed?: boolean;
  /** An image MIME type, or '' when the file could not be read. */
  mime: string;
  bytes?: number;
  alt?: string;
  source: ImageSource;
  /** Position on the page, for the "Page order" sort and on-page highlight. */
  domIndex: number;
}

export type SaveFormat = 'PNG' | 'JPEG' | 'PDF';
