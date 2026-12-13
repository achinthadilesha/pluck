// All the page's movement. Only transforms and opacity change, listeners are passive and
// pointer work is batched per frame. Visitors who ask for reduced motion get a still page.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;

// Reveal on first sight (works in every browser, unlike scroll timelines)
const reveals = document.querySelectorAll<HTMLElement>('[data-reveal]');
if (still || !('IntersectionObserver' in window)) reveals.forEach((el) => el.classList.add('in'));
else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  reveals.forEach((el) => io.observe(el));
}

// Header turns to glass once the page moves
const header = document.querySelector('.site-header');
const onScroll = () => header?.toggleAttribute('data-scrolled', scrollY > 24);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

/** Calls `paint` with the pointer position inside `el` (0..1), at most once per frame. */
function follow(el: HTMLElement, paint: (x: number, y: number) => void, leave: () => void): void {
  let frame = 0;
  let ev: PointerEvent | null = null;
  el.addEventListener(
    'pointermove',
    (e) => {
      ev = e;
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        if (!ev) return;
        const r = el.getBoundingClientRect();
        paint((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
      });
    },
    { passive: true },
  );
  el.addEventListener('pointerleave', () => {
    ev = null;
    cancelAnimationFrame(frame);
    frame = 0;
    leave();
  });
}

if (!still && fine) {
  // 3D tilt
  document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((el) => {
    const max = Number(el.dataset['tilt']) || 8;
    follow(
      el,
      (x, y) => {
        el.style.setProperty('--rx', `${((0.5 - y) * max).toFixed(2)}deg`);
        el.style.setProperty('--ry', `${((x - 0.5) * max).toFixed(2)}deg`);
        el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      },
      () => ['--rx', '--ry'].forEach((p) => el.style.removeProperty(p)),
    );
  });
  // Layers that drift with the pointer (depth parallax)
  const stage = document.querySelector<HTMLElement>('[data-stage]');
  if (stage)
    follow(
      stage,
      (x, y) => {
        stage.style.setProperty('--px', (x - 0.5).toFixed(3));
        stage.style.setProperty('--py', (y - 0.5).toFixed(3));
      },
      () => ['--px', '--py'].forEach((p) => stage.style.removeProperty(p)),
    );
  // Buttons lean toward the cursor
  document.querySelectorAll<HTMLElement>('[data-magnet]').forEach((el) => {
    follow(
      el,
      (x, y) => {
        el.style.translate = `${((x - 0.5) * 10).toFixed(1)}px ${((y - 0.5) * 8).toFixed(1)}px`;
      },
      () => (el.style.translate = ''),
    );
  });
}

// Pinned walkthrough: the step nearest the middle of the screen picks the picture
const steps = [...document.querySelectorAll<HTMLElement>('[data-step]')];
const frames = [...document.querySelectorAll<HTMLElement>('[data-frame]')];
if (steps.length) {
  const show = (i: number) => {
    steps.forEach((s, k) => s.toggleAttribute('data-on', k === i));
    frames.forEach((f, k) => f.toggleAttribute('data-on', k === i));
  };
  show(0);
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) show(steps.indexOf(e.target as HTMLElement));
    },
    { rootMargin: '-45% 0px -45% 0px' },
  );
  steps.forEach((s) => io.observe(s));
}

// Before / after slider
document.querySelectorAll<HTMLElement>('[data-compare]').forEach((box) => {
  const range = box.querySelector<HTMLInputElement>('input[type="range"]');
  range?.addEventListener('input', () => box.style.setProperty('--cut', `${range.value}%`));
});
export {};
