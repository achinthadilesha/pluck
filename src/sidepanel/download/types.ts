import type { EncodeNote } from '../../shared/encode/types.ts';
import type { FoundImage } from '../../shared/types.ts';

export type Phase =
  | 'waiting'
  | 'fetching'
  | 'converting'
  | 'saving'
  /** Processed, and waiting for the combined PDF or .zip to be written. */
  | 'ready'
  | 'saved'
  | 'failed'
  | 'cancelled';

export interface DownloadItem {
  image: FoundImage;
  /** 1-based position among the images being saved. */
  index: number;
  fileName: string;
  phase: Phase;
  /** 0–1 across fetching, converting and saving. */
  progress: number;
  /** Size of the source file; 0 until known. */
  sourceBytes: number;
  savedBytes: number;
  downloadId: number | null;
  notes: EncodeNote[];
}

export const isActive = (phase: Phase) =>
  phase === 'fetching' || phase === 'converting' || phase === 'saving';

export const isDone = (phase: Phase) => phase === 'ready' || phase === 'saved';
