import type { PdfImage } from './pdf.ts';

/** Things the user is told about a saved file. */
export type EncodeNote = 'downscaled' | 'first-frame' | 'metadata-kept' | 'jpeg-in-pdf';

export interface EncodeOptions {
  /** 'ORIGINAL' saves the source file in its own format. */
  format: 'PNG' | 'JPEG' | 'ORIGINAL';
  jpegQuality: number;
  jpegBackground: string;
  keepOriginalWhenMatching: boolean;
  stripMetadata: boolean;
}

export type Extension = 'png' | 'jpg' | 'pdf' | 'webp' | 'gif' | 'svg' | 'avif';

export interface Encoded {
  blob: Blob;
  extension: Extension;
  width: number;
  height: number;
  notes: EncodeNote[];
  /** Set instead of a finished file when the image will become a page of a combined PDF. */
  page?: PdfImage;
}

/** A fetched file, with its type read from its bytes. */
export interface SourceImage {
  bytes: Uint8Array<ArrayBuffer>;
  mime: string;
}
