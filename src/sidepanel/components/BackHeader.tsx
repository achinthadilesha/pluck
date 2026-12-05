import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { goTo } from '../state/route.ts';
import { BackIcon } from './icons.tsx';
import './back-header.css';

interface BackHeaderProps {
  title: string;
  /** Detail uses a smaller title than Export options. */
  subtle?: boolean;
  children?: ComponentChildren;
}

/** Header of a screen reached from the gallery. */
export function BackHeader({ title, subtle, children }: BackHeaderProps) {
  const button = useRef<HTMLButtonElement>(null);
  // Keyboard users arrive here with focus on something that no longer exists.
  useEffect(() => button.current?.focus(), []);

  return (
    <header class={subtle ? 'back-header back-header-subtle' : 'back-header'}>
      <button
        ref={button}
        type="button"
        class="back-button"
        aria-label="Back to gallery"
        onClick={() => goTo({ name: 'gallery' })}
      >
        <BackIcon />
      </button>
      <h1 class="back-title">{title}</h1>
      {children}
    </header>
  );
}
