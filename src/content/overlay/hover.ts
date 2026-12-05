/* Shows the pill over large images and hands downloads to the service worker. */
import { formatDimensions } from '../../shared/format.ts';
import type { PageFormat, WorkerMessage } from '../../shared/messages.ts';
import { DEFAULT_SETTINGS, loadSettings, watchSettings } from '../../shared/settings.ts';
import type { Settings } from '../../shared/settings.ts';
import type { FoundImage } from '../../shared/types.ts';
import type { Verify } from '../verify.ts';
import { createPill } from './pill.ts';
import { isHoverable } from './position.ts';
import { resolveImageElement } from './resolveElement.ts';

/** Long enough that passing over an image does not read its files. */
const DWELL_MS = 250;
/** Time to travel from the image to a pill that reaches beyond it. */
const LINGER_MS = 300;
const RESULT_MS = 2000;

function imageAt(x: number, y: number): HTMLImageElement | null {
  // Looks through overlays that sites often lay on top of their images.
  for (const element of document.elementsFromPoint(x, y)) {
    if (!(element instanceof HTMLImageElement)) continue;
    const { width, height } = element.getBoundingClientRect();
    if (isHoverable({ w: width, h: height })) return element;
  }
  return null;
}

export function installHover(verify: Verify): () => void {
  let settings: Settings = { ...DEFAULT_SETTINGS };
  let target: HTMLImageElement | null = null;
  let found: FoundImage | null = null;
  let busy = false;
  let status: string | null = null;
  let showTimer: ReturnType<typeof setTimeout> | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let pending: HTMLImageElement | null = null;
  const abort = new AbortController();

  const pill = createPill((format) => void save(format));

  const render = () => {
    if (!target?.isConnected) return hide();
    const rect = target.getBoundingClientRect();
    const label = status ?? (found ? formatDimensions(found.natural) : '…');
    pill.show({ label, upgraded: found?.upgradedVia != null, busy: busy || !found }, rect);
  };

  const hide = () => {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    hideTimer = undefined;
    pending = null;
    target = null;
    found = null;
    busy = false;
    status = null;
    pill.hide();
  };

  const show = async (image: HTMLImageElement) => {
    hide();
    target = image;
    render();
    const result = await resolveImageElement(image, verify, settings.alwaysOriginal).catch(
      () => null,
    );
    if (target !== image) return;
    if (!result) return hide();
    found = result;
    render();
  };

  async function save(format: PageFormat): Promise<void> {
    const image = found;
    if (!image || busy) return;
    busy = true;
    status = 'Saving…';
    render();
    const message: WorkerMessage = { type: 'DOWNLOAD', image, format };
    const saved = await chrome.runtime
      .sendMessage<WorkerMessage, boolean>(message)
      .catch(() => false);
    if (found !== image) return;
    status = saved ? 'Saved ✓' : 'Couldn’t save';
    render();
    setTimeout(() => {
      if (found !== image) return;
      busy = false;
      status = null;
      render();
    }, RESULT_MS);
  }

  const linger = () => {
    clearTimeout(showTimer);
    pending = null;
    if (target) hideTimer ??= setTimeout(hide, LINGER_MS);
  };
  const stay = () => {
    clearTimeout(hideTimer);
    hideTimer = undefined;
  };

  let frame = 0;
  const onMove = (event: PointerEvent) => {
    if (!settings.hoverButton) return;
    const overPill = event.composedPath().includes(pill.host);
    const { clientX, clientY } = event;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (overPill) {
        clearTimeout(showTimer);
        pending = null;
        return stay();
      }
      const image = imageAt(clientX, clientY);
      if (!image) return linger();
      if (image === target) {
        clearTimeout(showTimer);
        pending = null;
        return stay();
      }
      if (image === pending) return;
      clearTimeout(showTimer);
      pending = image;
      showTimer = setTimeout(() => void show(image), DWELL_MS);
    });
  };

  const follow = () => {
    if (!target) return;
    if (!target.isConnected) return hide();
    pill.move(target.getBoundingClientRect());
  };

  const options = { capture: true, passive: true, signal: abort.signal };
  document.addEventListener('pointermove', onMove, options);
  document.documentElement.addEventListener('pointerleave', linger, { signal: abort.signal });
  window.addEventListener('scroll', follow, options);
  window.addEventListener('resize', follow, options);
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') hide();
    },
    options,
  );

  const apply = (next: Settings) => {
    settings = next;
    if (!next.hoverButton) hide();
  };
  void loadSettings().then(apply);
  const unwatch = watchSettings(apply);

  return () => {
    abort.abort();
    cancelAnimationFrame(frame);
    hide();
    unwatch();
  };
}
