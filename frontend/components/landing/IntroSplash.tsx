'use client';

import { useEffect, useRef, useState } from 'react';

/** Fire this on window to replay the intro without leaving the page (e.g. logo tap on "/"). */
export const REPLAY_INTRO_EVENT = 'medigify:intro';

/**
 * Runs during HTML parsing, before first paint: marks <html data-intro> so
 * the page never flashes underneath the intro. Fixed string, no user input.
 */
const PRE_PAINT = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.setAttribute('data-intro','')}}catch(e){}`;

/**
 * Landing intro (preloader): "Medigify" sits dim in the centre, light fills
 * the letters left → right with a bright sweep, then the word zooms through
 * the "i" until it covers the screen and fades into the page.
 *
 * - Plays every time the landing page opens (and on REPLAY_INTRO_EVENT),
 *   never with reduced motion.
 * - Tap / click / any key skips it.
 * - Hero entrance animations wait for it (globals.css: html[data-intro]
 *   pauses .enter / .kinetic-word).
 */
export default function IntroSplash() {
  const [run, setRun] = useState(0);
  useEffect(() => {
    const replay = () => {
      window.scrollTo({ top: 0, behavior: 'instant' });
      setRun((r) => r + 1);
    };
    // Tapping the Medigify logo (links marked data-replay-intro) while already
    // on the landing page replays the intro instead of doing nothing.
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[data-replay-intro]');
      if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      replay();
    };
    window.addEventListener(REPLAY_INTRO_EVENT, replay);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener(REPLAY_INTRO_EVENT, replay);
      document.removeEventListener('click', onClick);
    };
  }, []);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: PRE_PAINT }} />
      <IntroPlayer key={run} />
    </>
  );
}

function IntroPlayer() {
  const rootRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const shineRef = useRef<HTMLSpanElement>(null);
  const iRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    const root = rootRef.current;
    const word = wordRef.current;
    const fill = fillRef.current;
    const shine = shineRef.current;
    const iEl = iRef.current;
    if (!root || !word || !fill || !shine || !iEl) return;

    // Client-side navigation to "/" doesn't run the pre-paint script: decide here too.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      html.removeAttribute('data-intro');
      return;
    }
    html.setAttribute('data-intro', '');
    // A previous run (or React's dev double-mount) may have hidden this node.
    root.style.display = '';

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Zoom through the stem of the first "i" (below its dot) so the screen fills solid.
    const wr = word.getBoundingClientRect();
    const ir = iEl.getBoundingClientRect();
    word.style.transformOrigin = `${ir.left - wr.left + ir.width / 2}px ${ir.top - wr.top + ir.height * 0.68}px`;
    // Big enough that the stem (~40% of the glyph box) covers the whole screen.
    const zoom = Math.max(40, Math.ceil((Math.max(window.innerWidth, window.innerHeight) * 2.2) / (ir.width * 0.4)));

    const timers: number[] = [];
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      html.removeAttribute('data-intro');
      document.body.style.overflow = prevOverflow;
      root.style.display = 'none';
    };

    const ease = 'cubic-bezier(.65,0,.35,1)';
    const anims: Animation[] = [
      word.animate([{ opacity: 0, transform: 'scale(0.96)' }, { opacity: 1, transform: 'scale(1)' }], {
        duration: 450,
        easing: 'cubic-bezier(.2,.8,.2,1)',
        fill: 'backwards',
      }),
      // Light fills the letters, left → right.
      fill.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)' }], {
        duration: 1150,
        delay: 250,
        easing: ease,
        fill: 'both',
      }),
      // Bright band rides the fill edge, then carries on past the word.
      shine.animate([{ backgroundPosition: '130% 0' }, { backgroundPosition: '-30% 0' }], {
        duration: 1300,
        delay: 250,
        easing: ease,
        fill: 'both',
      }),
      // Zoom through the "i" until it covers the screen.
      word.animate([{ transform: 'scale(1)' }, { transform: `scale(${zoom})` }], {
        duration: 750,
        delay: 1650,
        easing: 'cubic-bezier(.7,0,.84,0)',
        fill: 'forwards',
      }),
      // Then the whole layer fades into the page.
      root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 2250, easing: 'ease-out', fill: 'forwards' }),
    ];
    anims[anims.length - 1].onfinish = finish;

    // Safety net (e.g. a background tab where animations are paused).
    timers.push(window.setTimeout(finish, 4200));

    const skip = () => {
      anims.forEach((a) => a.pause());
      root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).onfinish = finish;
      timers.push(window.setTimeout(finish, 400));
    };
    root.addEventListener('pointerdown', skip, { once: true });
    window.addEventListener('keydown', skip, { once: true });

    return () => {
      root.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
      anims.forEach((a) => a.cancel());
      finish();
    };
  }, []);

  return (
    <>
      <div ref={rootRef} aria-hidden className="intro-splash fixed inset-0 z-[90] items-center justify-center overflow-hidden bg-bg-primary">
        <div
          ref={wordRef}
          className="relative select-none font-display text-[clamp(64px,19vw,190px)] font-bold leading-none tracking-[-0.045em] will-change-transform"
        >
          {/* Dim base */}
          <span className="block text-text-primary opacity-[0.14]">
            Med<span ref={iRef}>i</span>gify
          </span>
          {/* Light fill */}
          <span ref={fillRef} className="absolute inset-0 block text-text-primary" style={{ clipPath: 'inset(0 100% 0 0)' }}>
            Medigify
          </span>
          {/* Moving shine band */}
          <span ref={shineRef} className="intro-shine absolute inset-0 block">
            Medigify
          </span>
        </div>
      </div>
    </>
  );
}
