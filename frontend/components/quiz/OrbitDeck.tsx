'use client';

import { useRef, useState } from 'react';

/**
 * Orbit deck — flashcards fanned side by side (reference "orbit card stack").
 *  • active card centred and upright; neighbours tilt out to the left/right
 *  • tap the active card to flip it (3D)
 *  • once flipped: swipe right = "got it", swipe left = "review again";
 *    the whole fan slides along to the next card
 *  • desktop hover spreads the fan a little wider and lifts the active card
 * Pure CSS transforms + pointer events (no animation library).
 */

const SWIPE_PX = 80;
const VISIBLE = 2; // cards shown on each side

export interface OrbitDeckProps<T> {
  items: T[];
  index: number;
  flipped: boolean;
  onFlip: () => void;
  /** right = knew it, left = review again. Only fires when flipped. */
  onSwipe: (dir: 'left' | 'right') => void;
  renderFront: (item: T, i: number) => React.ReactNode;
  renderBack: (item: T, i: number) => React.ReactNode;
  /** card height in px */
  cardHeight?: number;
}

export default function OrbitDeck<T>({
  items,
  index,
  flipped,
  onFlip,
  onSwipe,
  renderFront,
  renderBack,
  cardHeight = 470,
}: OrbitDeckProps<T>) {
  const [dx, setDx] = useState(0);
  const [hover, setHover] = useState(false);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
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
    const d = dx;
    setDx(0);
    if (flipped && Math.abs(d) > SWIPE_PX) onSwipe(d > 0 ? 'right' : 'left');
  };

  if (!items[index]) return null;

  const spread = hover ? 66 : 60; // % of card width
  const hint = dx > 30 ? 'right' : dx < -30 ? 'left' : null;

  return (
    <div
      className="relative -mx-4 select-none overflow-hidden sm:mx-0"
      style={{ height: cardHeight + 70, perspective: '1600px', contain: 'paint' }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      {items.map((item, i) => {
        const o = i - index;
        if (Math.abs(o) > VISIBLE) return null;
        const isActive = o === 0;
        const abs = Math.abs(o);

        const transform = isActive
          ? `translateX(calc(-50% + ${dx}px)) translateY(${hover ? -10 : 0}px) rotate(${dx / 22}deg)`
          : `translateX(calc(-50% + ${o * spread}%)) translateY(${abs * 26}px) rotate(${o * 8}deg) scale(${1 - abs * 0.07})`;

        return (
          <div
            key={i}
            aria-hidden={!isActive}
            className={`absolute left-1/2 top-2 w-[min(76vw,320px)] ${dx && isActive ? '' : 'transition-[transform,opacity] duration-500 ease-[cubic-bezier(.2,.8,.2,1)]'}`}
            style={{
              height: cardHeight,
              transform,
              zIndex: 20 - abs,
              opacity: abs >= 2 ? 0.55 : 1,
              touchAction: isActive ? 'pan-y' : undefined,
            }}
            {...(isActive
              ? {
                  role: 'button',
                  tabIndex: 0,
                  'aria-label': flipped ? 'Card answer' : 'Flip card',
                  onPointerDown,
                  onPointerMove,
                  onPointerUp,
                  onPointerCancel: () => {
                    start.current = null;
                    setDx(0);
                  },
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !flipped) {
                      e.preventDefault();
                      onFlip();
                    }
                    if (flipped && e.key === 'ArrowRight') onSwipe('right');
                    if (flipped && e.key === 'ArrowLeft') onSwipe('left');
                  },
                }
              : {})}
          >
            <div
              className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]"
              style={{ transform: isActive && flipped ? 'rotateY(180deg)' : 'none' }}
            >
              <div className="absolute inset-0 [backface-visibility:hidden]">{renderFront(item, i)}</div>
              {isActive && (
                <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]">
                  {renderBack(item, i)}
                </div>
              )}
            </div>

            {isActive && hint && (
              <span
                className={`pointer-events-none absolute top-5 z-30 rounded-lg border-2 px-2.5 py-1 text-sm font-bold uppercase tracking-[0.1em] ${
                  hint === 'right' ? 'left-5 rotate-[-8deg] border-success text-success' : 'right-5 rotate-[8deg] border-error text-error'
                }`}
              >
                {hint === 'right' ? 'Got it' : 'Again'}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
