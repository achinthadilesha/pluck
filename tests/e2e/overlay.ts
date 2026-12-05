/* Reads the hover button, which lives in a closed shadow root, through the DevTools protocol. */
import type { CDPSession, Page } from '@playwright/test';

interface DomNode {
  nodeId: number;
  nodeName: string;
  nodeValue: string;
  attributes?: string[];
  children?: DomNode[];
  shadowRoots?: DomNode[];
}

export interface OverlayNode {
  nodeId: number;
  className: string;
  label: string;
  text: string;
  attributes: Record<string, string>;
}

const sessions = new WeakMap<Page, CDPSession>();

async function session(page: Page): Promise<CDPSession> {
  const existing = sessions.get(page) ?? (await page.context().newCDPSession(page));
  sessions.set(page, existing);
  return existing;
}

const textOf = (node: DomNode): string =>
  node.nodeName === '#text' ? node.nodeValue : (node.children ?? []).map(textOf).join('');

function find(node: DomNode, name: string): DomNode | undefined {
  if (node.nodeName === name) return node;
  for (const child of [...(node.children ?? []), ...(node.shadowRoots ?? [])]) {
    const found = find(child, name);
    if (found) return found;
  }
  return undefined;
}

/** Every element of the overlay, or none while it is hidden. */
export async function overlayNodes(page: Page): Promise<OverlayNode[]> {
  const cdp = await session(page);
  const { root } = (await cdp.send('DOM.getDocument', { depth: -1, pierce: true })) as unknown as {
    root: DomNode;
  };
  const host = find(root, 'PLUCK-OVERLAY');
  const result: OverlayNode[] = [];
  const visit = (node: DomNode) => {
    if (node.nodeName.startsWith('#')) return;
    const list = node.attributes ?? [];
    const attributes: Record<string, string> = {};
    for (let i = 0; i < list.length; i += 2) attributes[list[i] ?? ''] = list[i + 1] ?? '';
    result.push({
      nodeId: node.nodeId,
      className: attributes['class'] ?? '',
      label: attributes['aria-label'] ?? '',
      text: textOf(node),
      attributes,
    });
    (node.children ?? []).forEach(visit);
  };
  host?.shadowRoots?.[0]?.children?.forEach(visit);
  return result;
}

export async function overlayBox(page: Page, nodeId: number) {
  const cdp = await session(page);
  const { model } = await cdp.send('DOM.getBoxModel', { nodeId });
  const [left = 0, top = 0, , , right = 0, bottom = 0] = model.border;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export const dimensions = async (page: Page) =>
  (await overlayNodes(page)).find((node) => node.className === 'dims')?.text ?? null;

/** A real mouse click on an overlay button. */
export async function clickOverlay(page: Page, label: string): Promise<void> {
  const node = (await overlayNodes(page)).find((item) => item.label === label);
  if (!node) throw new Error(`No overlay button "${label}"`);
  const box = await overlayBox(page, node.nodeId);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}
