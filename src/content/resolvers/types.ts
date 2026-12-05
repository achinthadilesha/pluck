import type { UpgradeVia } from '../../shared/types.ts';

/** Larger versions of one image that the page itself points to. All URLs are absolute. */
export interface Links {
  /** Largest candidate of the element's srcset and of each <picture> source. */
  srcset: string[];
  /** A wrapping link to a full-size file. */
  anchor: string | null;
  /** Lazy-load and zoom data attributes. */
  data: string[];
}

export interface UpgradeCandidate {
  url: string;
  via: Exclude<UpgradeVia, null>;
}

export interface CdnRewriter {
  name: string;
  test: (url: string) => boolean;
  /** Possible URLs of the full-size file, best guess first. Empty when there is nothing to do. */
  upgrade: (url: string) => string[];
}
