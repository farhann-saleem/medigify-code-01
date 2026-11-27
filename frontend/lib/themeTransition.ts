/**
 * Pixel-wave theme switch.
 * 1. A grid of small squares in the NEW background colour pops in, spreading
 *    out from where the user tapped (stepped easing → chunky "pixel" feel).
 * 2. With the screen covered, the theme is swapped underneath.
 * 3. The squares dissolve in the same wave, revealing the new theme.
 * Skipped entirely when the user prefers reduced motion.
 */
export function runPixelTransition(origin: { x: number; y: number } | null, color: string, swap: () => void) {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    swap();
    return;
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  const size = w < 640 ? 32 : 44;
  const cols = Math.ceil(w / size);
  const rows = Math.ceil(h / size);
  const ox = origin?.x ?? w / 2;
  const oy = origin?.y ?? 0;
  const maxD = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy)) || 1;

  const WAVE = 260; // ms for the wave to cross the screen
  const JITTER = 80; // random per-pixel offset
  const POP = 130; // ms per pixel

  const overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '9999',
    pointerEvents: 'none',
    display: 'grid',
    gridTemplateColumns: `repeat(${cols}, ${size}px)`,
    gridAutoRows: `${size}px`,
  } as Partial<CSSStyleDeclaration>);

  const cells: { el: HTMLDivElement; delay: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const el = document.createElement('div');
      el.style.background = color;
      el.style.opacity = '0';
      const cx = c * size + size / 2;
      const cy = r * size + size / 2;
      const delay = (Math.hypot(cx - ox, cy - oy) / maxD) * WAVE + Math.random() * JITTER;
      cells.push({ el, delay });
      overlay.appendChild(el);
    }
  }
  document.body.appendChild(overlay);

  for (const { el, delay } of cells) {
    el.animate(
      [
        { opacity: 0, transform: 'scale(0.3)' },
        { opacity: 1, transform: 'scale(1.02)' },
      ],
      { duration: POP, delay, fill: 'forwards', easing: 'steps(3, end)' },
    );
  }

  const covered = WAVE + JITTER + POP + 30;
  window.setTimeout(() => {
    swap();
    // Give React a frame to paint the new theme under the pixels, then dissolve.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        for (const { el, delay } of cells) {
          el.animate(
            [
              { opacity: 1, transform: 'scale(1.02)' },
              { opacity: 0, transform: 'scale(0.3)' },
            ],
            { duration: POP, delay, fill: 'forwards', easing: 'steps(3, end)' },
          );
        }
        window.setTimeout(() => overlay.remove(), WAVE + JITTER + POP + 60);
      }),
    );
  }, covered);
}
