import type { ScanMessage } from '../shared/messages.ts';
import { forEachLimit } from '../shared/pool.ts';
import { createCollector } from './collect/index.ts';
import type { Candidate } from './collect/types.ts';
import { walkElements } from './collect/walk.ts';
import { dedupeCandidates } from './dedupe.ts';
import { resolveCandidate } from './resolve.ts';
import type { ResolveTools } from './resolve.ts';
import { createResultSet } from './results.ts';
import { watchPage } from './watch.ts';

/** Images in progress at once; their file reads share the verifier's six slots. */
const IMAGES_IN_FLIGHT = 12;

/**
 * One connection's scan: it streams each image as soon as it is resolved, then keeps adding
 * images that appear until the panel disconnects.
 */
export function createScanSession(
  emit: (message: ScanMessage) => void,
  signal: AbortSignal,
  tools: ResolveTools,
) {
  const collector = createCollector();
  const results = createResultSet(collector.isOnPage);
  let checked = 0;
  let total = 0;

  const report = () =>
    emit({
      type: 'SCAN_PROGRESS',
      found: results.found,
      checked,
      total,
      duplicates: results.duplicates,
    });

  const process = async (candidates: Candidate[]) => {
    const unique = dedupeCandidates(candidates);
    total += unique.length;
    report();
    await forEachLimit(unique, IMAGES_IN_FLIGHT, async ({ candidate, occurrences }) => {
      if (signal.aborted) return;
      // One unreadable image must not end the scan.
      const image = await resolveCandidate(candidate, tools).catch(() => null);
      checked++;
      const update = image && results.add(image, occurrences);
      if (update) emit({ type: 'SCAN_ITEM', image: update });
      report();
    });
  };

  return {
    async run(): Promise<void> {
      const watcher = watchPage((elements) => {
        const added = collector.collect(elements);
        if (added.length > 0) void process(added);
      }, signal);
      watcher.observe(document);

      await process(collector.collect(walkElements(document, watcher.observe)));
      emit({ type: 'SCAN_DONE', duplicates: results.duplicates });
    },
    /** The page elements that show these images. */
    elementsFor(ids: readonly string[]): Element[] {
      return ids
        .flatMap((id) => results.occurrencesOf(id))
        .map((occurrence) => collector.elementAt(occurrence))
        .filter((element): element is Element => element !== null);
    },
  };
}
