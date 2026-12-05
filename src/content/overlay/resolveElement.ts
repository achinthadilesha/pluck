import type { FoundImage } from '../../shared/types.ts';
import { createCollector } from '../collect/index.ts';
import { loadSize, toDataUrl } from '../probe.ts';
import { resolveCandidate } from '../resolve.ts';
import type { Verify } from '../verify.ts';

/** Runs the resolver chain for one <img>, as the scan would. */
export async function resolveImageElement(
  image: HTMLImageElement,
  verify: Verify,
  upgrade: boolean,
): Promise<FoundImage | null> {
  const candidate = createCollector()
    .collect([image])
    .find(({ source }) => source !== 'css-bg');
  if (!candidate) return null;
  return resolveCandidate(candidate, { verify, loadSize, blobToDataUrl: toDataUrl, upgrade });
}
