import type { ComponentChildren } from 'preact';
import './action-bar.css';

/** Full-width buttons pinned to the bottom of a screen. */
export function ActionBar({ children }: { children: ComponentChildren }) {
  return <div class="action-bar">{children}</div>;
}
