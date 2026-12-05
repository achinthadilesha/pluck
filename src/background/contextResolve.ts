/* Finds the best version of a right-clicked image, preferably by asking its page. */
import { resolveCandidate } from '../content/resolve.ts';
import { createVerifier } from '../content/verify.ts';
import type { PageMessage } from '../shared/messages.ts';
import { probeImage } from '../shared/probe.ts';
import type { ProbeResult } from '../shared/probe.ts';
import { loadSettings } from '../shared/settings.ts';
import type { FoundImage } from '../shared/types.ts';

function askPage(tabId: number, frameId: number, srcUrl: string): Promise<FoundImage | null> {
  const message: PageMessage = { type: 'RESOLVE_CONTEXT', srcUrl };
  return chrome.tabs.sendMessage<PageMessage, FoundImage | null>(tabId, message, { frameId });
}

async function fromPage(
  tabId: number,
  frameId: number,
  srcUrl: string,
): Promise<FoundImage | null> {
  try {
    return await askPage(tabId, frameId, srcUrl);
  } catch {
    // The tab was open before Pluck was installed or reloaded: add the page script now.
    const file = chrome.runtime.getManifest().content_scripts?.[0]?.js?.[0];
    if (!file || frameId !== 0) return null;
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: [file] });
      return await askPage(tabId, frameId, srcUrl);
    } catch {
      return null;
    }
  }
}

/** Without the page, only the address itself can be improved, through the CDN rules. */
async function fromAddress(srcUrl: string): Promise<FoundImage | null> {
  if (!/^(https?|data):/i.test(srcUrl)) return null;
  const { alwaysOriginal } = await loadSettings();
  return resolveCandidate(
    {
      url: srcUrl,
      source: 'img',
      domIndex: 0,
      displayed: { w: 0, h: 0 },
      links: { srcset: [], anchor: null, data: [] },
    },
    {
      verify: createVerifier((url) => probeImage(url), { cache: new Map<string, ProbeResult>() }),
      loadSize: async () => null,
      blobToDataUrl: async () => null,
      upgrade: alwaysOriginal,
    },
  );
}

export async function resolveClicked(
  srcUrl: string,
  tabId: number,
  frameId: number,
): Promise<FoundImage | null> {
  return (await fromPage(tabId, frameId, srcUrl)) ?? fromAddress(srcUrl);
}
