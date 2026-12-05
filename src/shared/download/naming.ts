import { fileName, folderPath, originalName, siteName } from '../filename.ts';
import type { NameValues } from '../filename.ts';
import type { FoundImage } from '../types.ts';

/** What every file of one download has in common. */
export interface Naming {
  pattern: string;
  /** Relative to the Downloads folder. */
  folder: string;
  site: string;
  total: number;
  date: Date;
}

export function nameValues(
  naming: Naming,
  image: FoundImage,
  index: number,
  size: { width: number; height: number },
): NameValues {
  const { site, total, date } = naming;
  return {
    site,
    total,
    date,
    index,
    width: size.width,
    height: size.height,
    original: originalName(image.resolvedUrl),
    alt: image.alt ?? '',
  };
}

export function createNaming(
  patterns: { filenamePattern: string; folderPattern: string },
  pageUrl: string,
  total: number,
  date = new Date(),
): Naming {
  const site = siteName(pageUrl);
  const folder = folderPath(patterns.folderPattern, {
    site,
    total,
    date,
    index: 1,
    width: 0,
    height: 0,
    original: '',
    alt: '',
  });
  return { pattern: patterns.filenamePattern, folder, site, total, date };
}

export function outputName(
  naming: Naming,
  image: FoundImage,
  index: number,
  size: { width: number; height: number },
  extension: string,
): string {
  return fileName(naming.pattern, nameValues(naming, image, index, size), extension);
}

/** The name of a bundle: "unsplash.com-2026-01-05.zip". */
export function archiveName({ site, date }: Naming): string {
  return fileName(
    '{site}-{date}',
    { site, date, total: 1, index: 1, width: 0, height: 0, original: '', alt: '' },
    'zip',
  );
}

export const pathIn = (naming: Naming, name: string) =>
  naming.folder ? `${naming.folder}/${name}` : name;
