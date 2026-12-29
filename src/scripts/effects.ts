/**
 * Global micro-interactions:
 *  - spark bursts on `.btn` / `[data-spark]` hover + press
 *  - scroll reveal for `.reveal`
 * All motion is skipped when the user prefers reduced motion.
 */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const SPARK_COLORS: Record<string, string> = {
  acid: '#39ff14',
  pink: '#ff007f',
  toxic: '#b44dff',
};

function sparkColor(el: HTMLElement) {
  if (el.classList.contains('btn--pink')) return SPARK_COLORS.pink;
  if (el.classList.contains('btn--toxic')) return SPARK_COLORS.toxic;
  return el.dataset.sparkColor ?? SPARK_COLORS.acid;
}

export function burst(el: HTMLElement, x: number, y: number, count = 10) {
  if (reduceMotion.matches) return;
  const color = sparkColor(el);
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    s.setAttribute('aria-hidden', 'true');
    const angle = Math.random() * Math.PI * 2;
    const dist = 18 + Math.random() * 38;
    s.style.setProperty('--x', `${x}px`);
    s.style.setProperty('--y', `${y}px`);
    s.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    s.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
    s.style.setProperty('--d', `${380 + Math.random() * 380}ms`);
    s.style.setProperty('--spark-c', Math.random() > 0.75 ? '#ff007f' : color);
    s.addEventListener('animationend', () => s.remove(), { once: true });
    el.appendChild(s);
  }
}

// Delegated, so buttons rendered later (e.g. the arcade) spark too.
function initSparks() {
  const SEL = '.btn, [data-spark]';
  const lastBurst = new WeakMap<HTMLElement, number>();

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = (e.target as Element).closest<HTMLElement>(SEL);
    if (!el || el.contains(e.relatedTarget as Node)) return; // only on entry
    const now = performance.now();
    if (now - (lastBurst.get(el) ?? 0) < 350) return; // don't spam on jitter
    lastBurst.set(el, now);
    const r = el.getBoundingClientRect();
    burst(el, e.clientX - r.left, e.clientY - r.top, 6);
  });

  document.addEventListener('pointerdown', (e) => {
    const el = (e.target as Element).closest<HTMLElement>(SEL);
    if (!el) return;
    const r = el.getBoundingClientRect();
    burst(el, e.clientX - r.left, e.clientY - r.top, 14);
  });
}

function initReveal() {
  const els = document.querySelectorAll<HTMLElement>('.reveal');
  if (reduceMotion.matches || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.05 },
  );
  els.forEach((el) => io.observe(el));

  reduceMotion.addEventListener('change', (e) => {
    if (e.matches) {
      io.disconnect();
      els.forEach((el) => el.classList.add('is-in'));
    }
  });
}

initSparks();
initReveal();
