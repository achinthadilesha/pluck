/*
 * The hover pill and badge of design/screens/InPage.dc.html, inside a closed shadow root so
 * that page styles cannot reach it and it cannot move the page.
 */
import fontData from '../../../assets/fonts/inter-latin-wght-normal.woff2?inline';
import type { PageFormat } from '../../shared/messages.ts';
import tokens from '../../styles/tokens.css?inline';
import styles from './overlay.css?inline';
import { badgePosition, pillPosition } from './position.ts';
import type { Rect } from './position.ts';

const FONT_FAMILY = 'Pluck Inter';
const SVG = 'http://www.w3.org/2000/svg';

let fontRequested = false;

/** Added from memory, so it works whatever the page's content security policy allows. */
function loadFont(): void {
  if (fontRequested) return;
  fontRequested = true;
  const binary = atob(fontData.slice(fontData.indexOf(',') + 1));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const face = new FontFace(FONT_FAMILY, bytes, { weight: '100 900' });
  document.fonts.add(face);
  void face.load().catch(() => {});
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function downloadIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  const attributes = { width: '16', height: '16', viewBox: '0 0 24 24', 'aria-hidden': 'true' };
  for (const [name, value] of Object.entries(attributes)) svg.setAttribute(name, value);
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', 'M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 20h14');
  svg.append(path);
  return svg;
}

export interface PillView {
  /** Dimensions, or what is happening. */
  label: string;
  upgraded: boolean;
  busy: boolean;
}

export function createPill(onSave: (format: PageFormat) => void) {
  const host = document.createElement('pluck-overlay');
  // Inline and important, so page styles such as `body > * { display: none }` cannot win.
  const hostStyle = {
    all: 'initial',
    position: 'fixed',
    top: '0',
    left: '0',
    width: '0',
    height: '0',
    'z-index': '2147483647',
  };
  for (const [property, value] of Object.entries(hostStyle)) {
    host.style.setProperty(property, value, 'important');
  }
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`${tokens.replace(':root', ':host')}\n${styles}`);
  root.adoptedStyleSheets = [sheet];

  const pill = element('div', 'pill');
  pill.setAttribute('role', 'toolbar');
  pill.setAttribute('aria-label', 'Pluck');
  const label = element('span', 'dims');
  label.setAttribute('aria-live', 'polite');
  const button = (className: string, name: string, format: PageFormat, text = '') => {
    const node = element('button', className, text);
    node.type = 'button';
    node.setAttribute('aria-label', name);
    node.addEventListener('click', (event) => {
      // Only real clicks: a page script must not be able to start downloads.
      if (event.isTrusted) onSave(format);
    });
    return node;
  };
  const buttons = [
    ...(['PNG', 'JPEG', 'PDF'] as const).map((format) =>
      button('format', `Download as ${format}`, format, format),
    ),
    button('original', 'Download original', 'ORIGINAL'),
  ];
  buttons.at(-1)?.append(downloadIcon());
  pill.append(label, ...buttons);
  const badge = element('span', 'badge', 'HD ↑ original available');
  root.append(pill, badge);

  const place = (node: HTMLElement, at: { x: number; y: number } | null) => {
    node.style.visibility = at ? 'visible' : 'hidden';
    if (at) node.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
  };

  return {
    host,
    show(view: PillView, image: Rect): void {
      loadFont();
      if (!host.isConnected) document.documentElement.append(host);
      label.textContent = view.label;
      for (const node of buttons) node.disabled = view.busy;
      badge.hidden = !view.upgraded;
      this.move(image);
    },
    move(image: Rect): void {
      const viewport = {
        w: document.documentElement.clientWidth,
        h: document.documentElement.clientHeight,
      };
      const size = { w: pill.offsetWidth, h: pill.offsetHeight };
      const at = pillPosition(image, size, viewport);
      place(pill, at);
      if (badge.hidden) return;
      const badgeSize = { w: badge.offsetWidth, h: badge.offsetHeight };
      place(badge, badgePosition(image, badgeSize, at.y + size.h, viewport));
    },
    hide(): void {
      host.remove();
    },
  };
}
