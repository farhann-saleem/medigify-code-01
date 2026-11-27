'use client';

import { useRef, useState } from 'react';

/**
 * Orbit deck — a tight stack of flashcards.
 *  • next cards peek out behind the active one (depth, slight alternating tilt)
 *  • tap the active card to flip it (3D)
 *  • once flipped: swipe right = "got it", swipe left = "review again"
 *  • desktop hover fans the deck out sideways and lifts the active card
 * Pure CSS transforms + pointer events (no animation library).
 */

const DEPTH = 3; // cards visible behind the active one
const SWIPE_PX = 90;

export interface OrbitDeckProps<T> {
  items: T[];
  index: number;
  flipped: boolean;
  onFlip: () => void;
  /** right = knew it, left = review again. Only fires when flipped. */
  onSwipe: (dir: 'left' | 'right') => void;
  renderFront: (item: T) => React.ReactNode;
  renderBack: (item: T) => React.ReactNode;
  renderPeek?: (item: T, position: number) => React.ReactNode;
  height?: string;
}

export default function OrbitDeck<T>({
  items,
  index,
  flipped,
  onFlip,
  onSwipe,
  renderFront,
  renderBack,
  renderPeek,
  height = 'max(400px, calc(100dvh - 300px))',
}: OrbitDeckProps<T>) {
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<'left' | 'right' | null>(null);
  const [fanned, setFanned] = useState(false);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const finish = (dir: 'left' | 'right') => {
    setLeaving(dir);
    window.setTimeout(() => {
      setLeaving(null);
      setDx(0);
      onSwipe(dir);
    }, 220);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (leaving) return;
    start.current = { x: e.clientX, y: e.clientY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const mx = e.clientX - start.current.x;
    const my = e.clientY - start.current.y;
    if (Math.abs(mx) > 6 && Math.abs(mx) > Math.abs(my)) start.current.moved = true;
    if (start.current.moved && flipped) setDx(mx);
  };
  const onPointerUp = () => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    if (!s.moved) {
      if (!flipped) onFlip();
      return;
    }
    if (flipped && Math.abs(dx) > SWIPE_PX) finish(dx > 0 ? 'right' : 'left');
    else setDx(0);
  };

  const behind = items.slice(index + 1, index + 1 + DEPTH);
  const active = items[index];
  if (!active) return null;

  const activeTransform = leaving
    ? `translateX(${leaving === 'right' ? 130 : -130}%) rotate(${leaving === 'right' ? 14 : -14}deg)`
    : dx
      ? `translateX(${dx}px) rotate(${dx / 18}deg)`
      : fanned
        ? 'translateY(-14px)'
        : 'none';

  const hint = dx > 30 ? 'right' : dx < -30 ? 'left' : null;

  return (
    <div
      className="relative mx-auto w-full select-none"
      style={{ height, perspective: '1400px' }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setFanned(true)}
      onPointerLeave={() => setFanned(false)}
    >
      {/* Cards behind (furthest first so the nearest paints on top) */}
      {[...behind].reverse().map((item, revI) => {
        const d = behind.length - revI; // 1 = just behind active
        const side = d % 2 === 0 ? -1 : 1;
        const transform = fanned
          ? `translateX(${side * d * 26}%) translateY(${d * 6}px) rotate(${side * d * 5}deg) scale(${1 - d * 0.04})`
          : `translateY(${-d * 15}px) scale(${1 - d * 0.055}) rotate(${side * d * 1.6}deg)`;
        return (
          <div
            key={index + d}
            aria-hidden
            className="absolute inset-0 rounded-[22px] border border-border bg-bg-surface-hover transition-transform duration-300 ease-out"
            style={{ transform, opacity: 1 - d * 0.22, zIndex: 10 - d }}
          >
            {renderPeek?.(item, index + d)}
          </div>
        );
      })}

      {/* Active card */}
      <div
        className={`absolute inset-0 z-20 touch-pan-y ${leaving || dx ? '' : 'transition-transform duration-300 ease-out'}`}
        style={{ transform: activeTransform, transition: leaving ? 'transform 220ms ease-in' : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          start.current = null;
          setDx(0);
        }}
        role="button"
        tabIndex={0}
        aria-label={flipped ? 'Card answer' : 'Flip card'}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !flipped) {
            e.preventDefault();
            onFlip();
          }
          if (flipped && e.key === 'ArrowRight') finish('right');
          if (flipped && e.key === 'ArrowLeft') finish('left');
        }}
      >
        <div
          className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]"
          style={{ transform: flipped ? 'rotateY(180deg)' : 'none' }}
        >
          <div className="absolute inset-0 overflow-y-auto rounded-[22px] border border-border bg-bg-surface p-5 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.45)] [backface-visibility:hidden]">
            {renderFront(active)}
          </div>
          <div className="absolute inset-0 overflow-y-auto rounded-[22px] border border-border bg-bg-surface p-5 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.45)] [backface-visibility:hidden] [transform:rotateY(180deg)]">
            {renderBack(active)}
          </div>
        </div>

        {/* Swipe verdict stamp */}
        {hint && (
          <span
            className={`label-mono pointer-events-none absolute top-5 z-30 rounded-md border-2 px-2 py-1 !text-sm ${
              hint === 'right' ? 'left-5 border-success !text-success' : 'right-5 border-error !text-error'
            }`}
          >
            {hint === 'right' ? 'Got it' : 'Again'}
          </span>
        )}
      </div>
    </div>
  );
}
