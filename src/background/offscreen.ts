import { createLimiter } from '../shared/pool.ts';

const PAGE = 'src/offscreen/offscreen.html';

/** Opening and closing are done one at a time. */
const lifecycle = createLimiter(1);
let users = 0;

async function isOpen(): Promise<boolean> {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  });
  return contexts.length > 0;
}

/** Runs `task` while the offscreen document exists, closing it after the last user. */
export async function withOffscreen<T>(task: () => Promise<T>): Promise<T> {
  await lifecycle(async () => {
    if (!(await isOpen())) {
      await chrome.offscreen.createDocument({
        url: PAGE,
        reasons: [chrome.offscreen.Reason.BLOBS],
        justification: 'Converting images chosen with the hover button or the right-click menu',
      });
    }
    users++;
  });
  try {
    return await task();
  } finally {
    await lifecycle(async () => {
      users--;
      if (users === 0 && (await isOpen())) await chrome.offscreen.closeDocument();
    });
  }
}
