import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

let lenis: Lenis | null = null;
const scrollListeners = new Set<(y: number) => void>();
let lastEmittedY = -1;

function emitScroll(y: number) {
  if (y === lastEmittedY) return;
  lastEmittedY = y;
  for (const fn of scrollListeners) fn(y);
}

function start() {
  if (lenis) return;
  lenis = new Lenis({
    autoRaf: true,
    lerp: 0.1,
    wheelMultiplier: 1,
    // Touch keeps native momentum scrolling; Lenis only smooths wheel/trackpad
    syncTouch: false,
  });
  lenis.on('scroll', ({ scroll }: { scroll: number }) => emitScroll(scroll));
}

function stop() {
  lenis?.destroy();
  lenis = null;
}

if (!reduce.matches) start();

// Fallback when Lenis is stopped (e.g. reduced motion)
window.addEventListener(
  'scroll',
  () => {
    if (!lenis && scrollListeners.size) emitScroll(window.scrollY);
  },
  { passive: true },
);

// The electric button outlines re-render their turbulence filter every time its seed re-rolls.
// Freeze those SVG animations while the page is moving so scrolling only has to composite,
// and let them crackle again as soon as it settles.
const fxDefs = document.querySelector<SVGSVGElement>('[data-fx-defs]');
if (fxDefs) {
  let settle = 0;
  window.addEventListener(
    'scroll',
    () => {
      if (!settle) fxDefs.pauseAnimations();
      clearTimeout(settle);
      settle = window.setTimeout(() => {
        settle = 0;
        fxDefs.unpauseAnimations();
      }, 160);
    },
    { passive: true },
  );
}
reduce.addEventListener('change', (e) => (e.matches ? stop() : start()));

/** Scroll to an element, smooth via Lenis when active, instant otherwise. */
export function scrollToEl(el: HTMLElement, opts: { immediate?: boolean } = {}) {
  if (lenis) {
    // Lenis honours html { scroll-padding-top }, which clears the fixed header
    lenis.scrollTo(el, { immediate: opts.immediate });
  } else {
    el.scrollIntoView({ block: 'start' });
  }
}

/** Pause page scrolling (e.g. while the mobile drawer is open). */
export function lockScroll(locked: boolean) {
  if (!lenis) return;
  if (locked) lenis.stop();
  else lenis.start();
}

/**
 * Subscribe to scroll updates in the exact same frame as Lenis (eliminates 1-frame
 * double-rAF lag on parallax layers) and cleanly unsubscribe when off-screen.
 */
export function onSmoothScroll(fn: (y: number) => void) {
  scrollListeners.add(fn);
  return () => {
    scrollListeners.delete(fn);
  };
}

// In-page anchors: glide via Lenis, keep the URL hash, and move focus to the target
document.addEventListener('click', (e) => {
  if (!lenis || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
  if (!link) return;
  const hash = link.getAttribute('href')!;
  const target = hash === '#' || hash === '#top' ? document.body : document.getElementById(hash.slice(1));
  if (!target) return;

  e.preventDefault();
  if (target === document.body) lenis.scrollTo(0);
  else lenis.scrollTo(target);
  history.pushState(null, '', hash);

  if (target !== document.body) {
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }
});
