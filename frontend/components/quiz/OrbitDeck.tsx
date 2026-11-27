'use client';

import { useRef, useState } from 'react';

/**
 * Orbit deck — flashcards fanned side by side (reference "orbit card stack").
 *  • tap the centre card → flip to the answer; tap again → flip back
 *  • swipe left → next card, swipe right → previous card (free browsing)
 *  • tap a side card → jump to it
 *  • desktop: hover spreads the fan; ← / → keys browse, Enter/Space flips
 * No grading, no buttons. Pure CSS transforms + pointer events.
 */

const SWIPE_PX = 50;
const VISIBLE = 2; // cards shown on each side

export interface OrbitDeckProps<T> {
  items: T[];
  index: number;
  onIndexChange: (i: number) => void;
  flipped: boolean;
  onFlippedChange: (flipped: boolean) => void;
  renderFront: (item: T, i: number) => React.ReactNode;
  renderBack: (item: T, i: number) => React.ReactNode;
  cardHeight?: number;
  /** stable id per item, so per-card UI state (e.g. an armed delete) never leaks to the next card */
  getKey?: (item: T, i: number) => string;
}

export default function OrbitDeck<T>({
  items,
  index,
  onIndexChange,
  flipped,
  onFlippedChange,
  renderFront,
  renderBack,
  cardHeight = 430,
  getKey,
}: OrbitDeckProps<T>) {
  const [dx, setDx] = useState(0);
  const [hover, setHover] = useState(false);
  const start = useRef<{ x: number; y: number; moved: boolean; t: number } | null>(null);

  const go = (i: number) => {
    const next = Math.max(0, Math.min(items.length - 1, i));
    if (next !== index) {
      onFlippedChange(false);
      onIndexChange(next);
    }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    // Let buttons inside the card (e.g. Save) work normally.
    if ((e.target as HTMLElement).closest('[data-card-action]')) return;
    start.current = { x: e.clientX, y: e.clientY, moved: false, t: Date.now() };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    const mx = e.clientX - start.current.x;
    const my = e.clientY - start.current.y;
    if (!start.current.moved && Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) start.current.moved = true;
    if (start.current.moved) {
      // rubber-band at the ends
      const atEnd = (mx < 0 && index === items.length - 1) || (mx > 0 && index === 0);
      setDx(atEnd ? mx * 0.3 : mx);
    }
  };
  const onPointerUp = () => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const d = dx;
    setDx(0);
    if (!s.moved) {
      onFlippedChange(!flipped);
      return;
    }
    const fast = Date.now() - s.t < 250 && Math.abs(d) > 25;
    if (Math.abs(d) > SWIPE_PX || fast) go(d < 0 ? index + 1 : index - 1);
  };

  if (!items.length) return null;

  const spread = hover ? 66 : 60; // % of card width

  return (
    <div
      className="relative -mx-4 select-none overflow-hidden sm:mx-0"
      style={{ height: cardHeight + 70, perspective: '1600px', contain: 'paint' }}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
      role="region"
      aria-roledescription="carousel"
      aria-label="Flashcards"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(index + 1);
        if (e.key === 'ArrowLeft') go(index - 1);
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onFlippedChange(!flipped);
        }
      }}
    >
      {items.map((item, i) => {
        const o = i - index;
        if (Math.abs(o) > VISIBLE) return null;
        const isActive = o === 0;
        const abs = Math.abs(o);
        // While dragging, the whole fan follows the finger a little.
        const drag = dx * (isActive ? 1 : 0.35);

        const transform = isActive
          ? `translateX(calc(-50% + ${drag}px)) translateY(${hover ? -10 : 0}px) rotate(${dx / 26}deg)`
          : `translateX(calc(-50% + ${o * spread}% + ${drag}px)) translateY(${abs * 26}px) rotate(${o * 8}deg) scale(${1 - abs * 0.07})`;

        return (
          <div
            key={getKey ? getKey(item, i) : i}
            aria-hidden={!isActive}
            className={`absolute left-1/2 top-2 w-[min(76vw,320px)] ${dx ? '' : 'transition-[transform,opacity] duration-500 ease-[cubic-bezier(.2,.8,.2,1)]'} ${isActive ? 'cursor-pointer' : 'cursor-pointer'}`}
            style={{
              height: cardHeight,
              transform,
              zIndex: 20 - abs,
              opacity: abs >= 2 ? 0.55 : 1,
              touchAction: 'pan-y',
            }}
            onPointerDown={isActive ? onPointerDown : undefined}
            onPointerMove={isActive ? onPointerMove : undefined}
            onPointerUp={isActive ? onPointerUp : undefined}
            onPointerCancel={
              isActive
                ? () => {
                    start.current = null;
                    setDx(0);
                  }
                : undefined
            }
            onClick={isActive ? undefined : () => go(i)}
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
          </div>
        );
      })}
    </div>
  );
}
