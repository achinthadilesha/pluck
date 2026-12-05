import type { Settings } from './settings.ts';
import type { SaveFormat } from './types.ts';

/** How one download is made: the stored settings plus whatever was changed for it. */
export interface ExportOptions {
  format: SaveFormat;
  jpegQuality: number;
  jpegBackground: string;
  keepOriginalWhenMatching: boolean;
  stripMetadata: boolean;
  pdf: Settings['pdf'];
  /** 'auto' bundles into a .zip only above the threshold. */
  delivery: 'files' | 'zip' | 'auto';
  zipThreshold: number;
  filenamePattern: string;
  folderPattern: string;
}

export type ExportOverrides = Partial<Omit<ExportOptions, 'format'>>;

/** Separate files, one archive, or one combined PDF. */
export type Packaging = 'files' | 'zip' | 'pdf' | 'pdf-zip';

/** One PDF holding every image, whether or not it is then zipped. */
export const isCombinedPdf = (packaging: Packaging) =>
  packaging === 'pdf' || packaging === 'pdf-zip';

/** The result is a .zip, which is what "Save as" shows. */
export const isArchive = (packaging: Packaging) => packaging === 'zip' || packaging === 'pdf-zip';

export function exportOptions(
  settings: Settings,
  format: SaveFormat,
  overrides: ExportOverrides = {},
): ExportOptions {
  return {
    format,
    jpegQuality: settings.jpegQuality,
    jpegBackground: settings.jpegBackground,
    keepOriginalWhenMatching: settings.keepOriginalWhenMatching,
    stripMetadata: settings.stripMetadata,
    pdf: settings.pdf,
    delivery: settings.delivery === 'zip' ? 'zip' : 'auto',
    zipThreshold: settings.zipThreshold,
    filenamePattern: settings.filenamePattern,
    folderPattern: settings.folderPattern,
    ...overrides,
  };
}

export function packagingFor(options: ExportOptions, count: number): Packaging {
  // A combined PDF is already a single file, so only an explicit choice zips it.
  if (options.format === 'PDF' && options.pdf.combine === 'one') {
    return options.delivery === 'zip' ? 'pdf-zip' : 'pdf';
  }
  const overThreshold = options.zipThreshold > 0 && count > options.zipThreshold;
  const zip = options.delivery === 'zip' || (options.delivery === 'auto' && overThreshold);
  return zip ? 'zip' : 'files';
}
