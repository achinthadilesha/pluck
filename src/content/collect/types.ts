import type { ImageSource, Size } from '../../shared/types.ts';
import type { Links } from '../resolvers/types.ts';

/** An image reference found in the page, before it has been read. */
export interface Candidate {
  /** The URL the page shows. */
  url: string;
  source: ImageSource;
  domIndex: number;
  displayed: Size;
  /** Size the page already knows, used when the file cannot be read. */
  hint?: Size;
  alt?: string;
  /** Possible larger versions named by the page. */
  links: Links;
}

export type CandidateData = Omit<Candidate, 'domIndex'>;
