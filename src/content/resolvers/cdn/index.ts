import type { CdnRewriter, UpgradeCandidate } from '../types.ts';
import { amazon } from './amazon.ts';
import { cloudinary } from './cloudinary.ts';
import { google } from './google.ts';
import { imgix } from './imgix.ts';
import { medium } from './medium.ts';
import { pinterest } from './pinterest.ts';
import { reddit } from './reddit.ts';
import { shopify } from './shopify.ts';
import { twitter } from './twitter.ts';
import { wikimedia } from './wikimedia.ts';
import { wordpress } from './wordpress.ts';

export const REWRITERS: readonly CdnRewriter[] = [
  wordpress,
  shopify,
  cloudinary,
  imgix,
  twitter,
  pinterest,
  wikimedia,
  google,
  amazon,
  reddit,
  medium,
];

export function isCdnUrl(url: string): boolean {
  return REWRITERS.some((rewriter) => rewriter.test(url));
}

export function cdnCandidates(url: string): UpgradeCandidate[] {
  return REWRITERS.filter((rewriter) => rewriter.test(url)).flatMap((rewriter) =>
    rewriter
      .upgrade(url)
      .map((guess): UpgradeCandidate => ({ url: guess, via: `cdn:${rewriter.name}` })),
  );
}
