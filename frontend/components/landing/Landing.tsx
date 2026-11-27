'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Clock } from 'lucide-react';
import type { MCQ } from '@/lib/types';
import { CardBack, CardFront } from '@/components/quiz/FlashFaces';
import SubjectWheel, { type SubjectDatum } from '@/components/charts/SubjectWheel';
import StartCta from './StartCta';

/* ────────────────────────────────────────────────────────────────────────
 * Calm & premium landing. Real app UI as the preview (no phone frame),
 * one-time scroll reveals, a scroll story for "how it works", an endless
 * strip of exam boards, FAQ dropdowns. CSS + IntersectionObserver only.
 * ──────────────────────────────────────────────────────────────────────── */

const SAMPLE: MCQ[] = [
  {
    id: 's1',
    statement: 'The SA node is supplied by which artery in most people?',
    options: { a: 'Left circumflex', b: 'LAD', c: 'Right coronary artery', d: 'Posterior descending' },
    correct_option: 'c',
    explanation: { c: 'In about 60% of people the SA nodal artery arises from the right coronary artery.' },
    subject: 'Physiology',
    topic: 'Cardiac conduction',
    tags: [],
    year: null,
    academic_year: 1,
    difficulty: 'moderate',
    module: 'Cardiovascular Module',
  },
  {
    id: 's2',
    statement: 'Which enzyme deficiency causes phenylketonuria (PKU)?',
    options: { a: 'Tyrosinase', b: 'Phenylalanine hydroxylase', c: 'Homogentisate oxidase', d: 'Cystathionine synthase' },
    correct_option: 'b',
    explanation: { b: 'PKU is caused by deficient phenylalanine hydroxylase, so phenylalanine builds up.' },
    subject: 'Biochemistry',
    topic: 'Amino acid metabolism',
    tags: [],
    year: null,
    academic_year: 1,
    difficulty: 'easy',
    module: 'Foundation Module',
  },
  {
    id: 's3',
    statement: 'Which cranial nerve carries taste from the anterior two-thirds of the tongue?',
    options: { a: 'CN IX', b: 'CN VII', c: 'CN V', d: 'CN X' },
    correct_option: 'b',
    explanation: { b: 'Taste from the anterior 2/3 travels in the chorda tympani, a branch of the facial nerve (CN VII).' },
    subject: 'Anatomy',
    topic: 'Head & neck',
    tags: [],
    year: null,
    academic_year: 1,
    difficulty: 'easy',
    module: 'Foundation Module',
  },
];

/**
 * Looping strip. To show an OFFICIAL logo, drop the file into
 * frontend/public/logos/ and set `logo` (e.g. '/logos/uhs.svg').
 * Entries without a logo show the name as text.
 */
const BOARDS: { name: string; logo?: string }[] = [
  { name: 'University of Health Sciences, Lahore', logo: '/logos/uhs.webp' },
  { name: 'National University of Medical Sciences', logo: '/logos/nums.webp' },
  { name: 'Khyber Medical University', logo: '/logos/kmu.webp' },
  { name: 'Dow University of Health Sciences', logo: '/logos/duhs.webp' },
  { name: 'Liaquat University of Medical & Health Sciences', logo: '/logos/lumhs.webp' },
  { name: 'Pakistan Medical & Dental Council (MDCAT)', logo: '/logos/pmdc.webp' },
];

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(m.matches);
    void Promise.resolve().then(update);
    m.addEventListener('change', update);
    return () => m.removeEventListener('change', update);
  }, []);
  return reduced;
}

function useOnScreen<T extends HTMLElement>(threshold = 0.35) {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, on };
}

/** Fades/slides content in once, the first time it scrolls into view. */
function Rise({ children, delay = 0, className = '' }: { children: React.ReactNode; delay?: number; className?: string }) {
  const { ref, on } = useOnScreen<HTMLDivElement>(0.15);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (on && !seen) void Promise.resolve().then(() => setSeen(true));
  }, [on, seen]);
  return (
    <div
      ref={ref}
      className={`transition-[opacity,transform] duration-700 ease-[cubic-bezier(.2,.8,.2,1)] ${seen ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/** Above-the-fold entrance (CSS only, always plays). */
function Enter({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  return (
    <div className="enter" style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/* ── Hero ───────────────────────────────────────────────────────────── */

function HeroDeck() {
  const reduced = usePrefersReducedMotion();
  const [flipped, setFlipped] = useState(false);
  useEffect(() => {
    if (reduced) return;
    const t = window.setInterval(() => setFlipped((f) => !f), 3200);
    return () => window.clearInterval(t);
  }, [reduced]);

  const W = 'w-[min(68vw,280px)]';
  return (
    <div aria-hidden className="relative mx-auto h-[410px] w-full max-w-[520px] select-none overflow-hidden [contain:paint] [perspective:1600px]">
      {[
        { q: SAMPLE[1], t: 'translateX(calc(-50% - 54%)) translateY(28px) rotate(-9deg) scale(0.92)', z: 1 },
        { q: SAMPLE[2], t: 'translateX(calc(-50% + 54%)) translateY(28px) rotate(9deg) scale(0.92)', z: 1 },
      ].map(({ q, t, z }) => (
        <div key={q.id} className={`absolute left-1/2 top-4 h-[360px] ${W}`} style={{ transform: t, zIndex: z }}>
          <CardFront q={q} position={q.id === 's2' ? 2 : 3} />
        </div>
      ))}
      <div className={`absolute left-1/2 top-0 z-10 h-[360px] ${W} -translate-x-1/2`}>
        <div
          className="relative h-full w-full transition-transform duration-700 [transform-style:preserve-3d]"
          style={{ transform: flipped ? 'rotateY(180deg)' : 'none' }}
        >
          <div className="absolute inset-0 [backface-visibility:hidden]">
            <CardFront q={SAMPLE[0]} position={1} />
          </div>
          <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]">
            <CardBack q={SAMPLE[0]} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="mx-auto max-w-6xl px-4 pt-10 pb-6 sm:px-6 md:pt-20">
      <div className="grid items-center gap-8 md:grid-cols-[1.05fr_1fr] md:gap-4">
        <div>
          <Enter>
            <p className="label-mono">For Pakistani medical students</p>
          </Enter>
          <Enter delay={80}>
            <h1 id="hero-heading" className="display mt-4 text-[42px] leading-[1.02] text-text-primary [text-wrap:balance] sm:text-[60px] md:text-[70px]">
              Ace Your Medical Exams,
              <br />
              <span className="text-text-secondary [text-wrap:balance]">One Question at a Time</span>
            </h1>
          </Enter>
          <Enter delay={160}>
            <p className="mt-5 max-w-md text-[17px] leading-relaxed text-text-secondary">
              Pakistan&apos;s smartest question bank, past papers, spaced-repetition flashcards, and high-yield mock tests —
              built around how you actually study.
            </p>
          </Enter>
          <Enter delay={240}>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <StartCta />
              <a href="#how-it-works" className="inline-flex min-h-[52px] items-center rounded-xl px-4 font-semibold text-text-primary underline-offset-4 hover:underline">
                See how it works
              </a>
            </div>
          </Enter>
        </div>
        <Enter delay={200}>
          <HeroDeck />
        </Enter>
      </div>
    </section>
  );
}

/* ── Looping strip ──────────────────────────────────────────────────── */

export function BoardsStrip() {
  const row = (
    <ul className="flex shrink-0 items-center">
      {/* set repeated so one loop is always wider than the screen (no gap on big monitors) */}
      {[...BOARDS, ...BOARDS].map((b, i) => (
        <li key={`${b.name}-${i}`} className="flex items-center">
          <span className="flex items-center whitespace-nowrap px-3 md:px-4">
            {b.logo ? (
              // Light plate so every logo reads the same on light and dark themes.
              <span className="flex h-16 items-center rounded-2xl border border-card-line bg-card-bg px-5 md:h-[72px] md:px-6">
                {/* eslint-disable-next-line @next/next/no-img-element -- small static logos */}
                <img src={b.logo} alt={b.name} title={b.name} className="h-10 w-auto object-contain md:h-12" decoding="async" />
              </span>
            ) : (
              <span className="font-display text-[22px] font-semibold tracking-[-0.02em] text-text-secondary md:text-[28px]">{b.name}</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Exam boards and courses" className="border-y border-border py-6 md:py-8">
      <p className="label-mono mb-4 text-center">Made for the exams you&apos;re sitting</p>
      <div className="marquee">
        <div className="marquee-track">
          {row}
          <div aria-hidden>{row}</div>
        </div>
      </div>
      <p className="mx-auto mt-4 max-w-md px-4 text-center text-[11px] leading-relaxed text-text-secondary opacity-70">
        Logos belong to their respective institutions. Medigify is an independent study platform and is not affiliated
        with or endorsed by them.
      </p>
    </section>
  );
}

/* ── How it works: scroll story ─────────────────────────────────────── */

function PickPreview({ active }: { active: boolean }) {
  const steps = ['Cardiovascular', 'Physiology', 'Moderate', '20 questions'];
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setN((x) => (x + 1) % (steps.length + 2)), 700);
    return () => window.clearInterval(t);
  }, [active, steps.length]);
  const groups = [
    { label: 'Module', items: ['Cardiovascular', 'Foundation', 'Respiratory'] },
    { label: 'Subject', items: ['Anatomy', 'Physiology', 'Pathology'] },
    { label: 'Difficulty', items: ['Easy', 'Moderate', 'Hard'] },
    { label: 'Questions', items: ['10', '20 questions', '30'] },
  ];
  return (
    <div className="space-y-4 rounded-[28px] border border-border bg-bg-surface p-5">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="label-mono mb-2">{g.label}</p>
          <div className="flex flex-wrap gap-2">
            {g.items.map((it) => {
              const on = steps.slice(0, n).includes(it);
              return (
                <span
                  key={it}
                  className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors duration-300 ${
                    on ? 'btn-solid border-transparent' : 'border-border text-text-primary'
                  }`}
                >
                  {it}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function TestPreview({ active }: { active: boolean }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setT((x) => (x + 1) % 8), 650);
    return () => window.clearInterval(id);
  }, [active]);
  const picked = t >= 2;
  const revealed = t >= 5;
  const q = SAMPLE[0];
  return (
    <div className="rounded-[28px] border border-border bg-bg-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1 font-mono text-sm tabular-nums text-text-primary">
          <Clock className="h-4 w-4" /> 0:{String(59 - t * 4).padStart(2, '0')}
        </span>
        <span className="label-mono">04 / 20</span>
      </div>
      <p className="text-[17px] font-medium leading-snug text-text-primary">{q.statement}</p>
      <div className="mt-4 space-y-2">
        {(Object.keys(q.options) as (keyof MCQ['options'])[]).map((k) => {
          const isPick = picked && k === 'c';
          const isRight = revealed && k === q.correct_option;
          return (
            <div
              key={k}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors duration-300 ${
                isRight ? 'border-success bg-success/10' : isPick ? 'border-text-primary bg-accent-soft' : 'border-border'
              }`}
            >
              <span className="font-mono text-xs uppercase text-text-secondary">{k}</span>
              <span className="flex-1 text-text-primary">{q.options[k]}</span>
              {isRight && <Check className="h-4 w-4 text-success" />}
            </div>
          );
        })}
      </div>
      <p className={`mt-4 text-sm transition-opacity duration-300 ${revealed ? 'opacity-100' : 'opacity-0'}`}>
        <span className="display text-2xl text-text-primary">17/20</span>
        <span className="ml-2 text-text-secondary">answers shown only after you submit</span>
      </p>
    </div>
  );
}

const WHEEL_FULL: SubjectDatum[] = [
  { subject: 'Anatomy', accuracy: 72, answered: 40, available: 397 },
  { subject: 'Physiology', accuracy: 64, answered: 52, available: 430 },
  { subject: 'Biochemistry', accuracy: 81, answered: 30, available: 454 },
  { subject: 'Pathology', accuracy: 48, answered: 22, available: 201 },
  { subject: 'Pharmacology', accuracy: 55, answered: 18, available: 133 },
  { subject: 'Histology', accuracy: 90, answered: 12, available: 144 },
  { subject: 'Embryology', accuracy: 38, answered: 16, available: 191 },
  { subject: 'Community medicine', accuracy: null, answered: 0, available: 22 },
];

function CardsPreview({ active }: { active: boolean }) {
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    if (active) void Promise.resolve().then(() => setGrown(true));
  }, [active]);
  const data = grown ? WHEEL_FULL : WHEEL_FULL.map((d) => ({ ...d, accuracy: d.accuracy === null ? null : 4 }));
  return (
    <div className="rounded-[28px] border border-border bg-bg-surface p-4">
      <SubjectWheel data={data} overall={grown ? 67 : null} />
    </div>
  );
}

const STEPS = [
  {
    n: '01',
    tab: 'Pick',
    title: 'Pick what to study',
    text: 'Choose a module, a subject and how hard you want it. Five questions or sixty, your call.',
    facts: ['5 modules', '8 subjects', '3 levels'],
    Preview: PickPreview,
  },
  {
    n: '02',
    tab: 'Practise',
    title: 'Flip, quiz or sit a test',
    text: 'Flashcards to learn, a quiz for instant answers, or a timed test that shows results only after you submit.',
    facts: ['Every option explained', '1 min per question', 'Results saved'],
    Preview: TestPreview,
  },
  {
    n: '03',
    tab: 'Review',
    title: 'Watch weak spots close',
    text: 'Every question you miss becomes a card you can flip later. Your subject wheel shows where to focus next.',
    facts: ['Mistakes saved', 'Retake any test', 'Accuracy per subject'],
    Preview: CardsPreview,
  },
];

function Facts({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-2">
      {items.map((f) => (
        <li key={f} className="rounded-full border border-border px-3 py-1 text-xs font-medium text-text-secondary">
          {f}
        </li>
      ))}
    </ul>
  );
}

/* Phone: one compact card with 3 tabs. Auto-advances while on screen; swipe or tap to switch. */
function HowItWorksPhone() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const { ref, on } = useOnScreen<HTMLDivElement>(0.4);
  const reduced = usePrefersReducedMotion();
  const startX = useRef<number | null>(null);

  useEffect(() => {
    if (!on || paused || reduced) return;
    const t = window.setTimeout(() => setI((x) => (x + 1) % STEPS.length), 5200);
    return () => window.clearTimeout(t);
  }, [on, paused, reduced, i]);

  const go = (n: number) => {
    setPaused(true);
    setI((n + STEPS.length) % STEPS.length);
  };
  const step = STEPS[i];
  const { Preview } = step;

  return (
    <div ref={ref} className="mt-8 md:hidden">
      <div role="tablist" aria-label="How it works steps" className="flex rounded-2xl border border-border p-1">
        {STEPS.map((st, n) => (
          <button
            key={st.n}
            role="tab"
            aria-selected={n === i}
            onClick={() => go(n)}
            className={`relative flex h-11 flex-1 items-center justify-center gap-1.5 overflow-hidden rounded-xl text-sm font-semibold transition-colors ${
              n === i ? 'btn-solid' : 'text-text-primary'
            }`}
          >
            <span className="label-mono !text-[10px] !text-current opacity-60">{st.n}</span> {st.tab}
            {/* progress for the auto-advance */}
            {n === i && on && !paused && !reduced && (
              <span key={i} aria-hidden className="absolute inset-x-3 bottom-1 h-[2px] origin-left animate-[grow_5.2s_linear_forwards] rounded-full bg-current opacity-30" />
            )}
          </button>
        ))}
      </div>

      <div
        className="mt-4"
        onTouchStart={(e) => {
          startX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (startX.current === null) return;
          const dx = e.changedTouches[0].clientX - startX.current;
          startX.current = null;
          if (Math.abs(dx) > 45) go(i + (dx < 0 ? 1 : -1));
        }}
      >
        <div key={i} className="animate-[fadeIn_.45s_ease-out]">
          <h3 className="display text-[30px] leading-[1.05] text-text-primary">{step.title}</h3>
          <p className="mt-2 text-[16px] leading-relaxed text-text-secondary">{step.text}</p>
          <Facts items={step.facts} />
          <div className="mt-5">
            <Preview active={on} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* Desktop: steps on the left with a progress rail, sticky preview on the right. */
function HowItWorksDesktop() {
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const stepEls = useRef<(HTMLDivElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const { Preview } = STEPS[active];

  useEffect(() => {
    // Only 3 elements to measure, so measuring on every scroll event is cheap.
    const update = () => {
      const mid = window.innerHeight / 2;
      let best = 0;
      let bestD = Infinity;
      stepEls.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      setActive(best);
      const list = listRef.current?.getBoundingClientRect();
      if (list) setProgress(Math.max(0, Math.min(1, (mid - list.top) / list.height)));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div className="hidden md:grid md:grid-cols-[1fr_1.05fr] md:gap-16">
      <div ref={listRef} className="relative pl-8">
        {/* rail */}
        <span aria-hidden className="absolute left-0 top-0 h-full w-[2px] bg-border" />
        <span aria-hidden className="absolute left-0 top-0 w-[2px] bg-text-primary transition-[height] duration-150" style={{ height: `${progress * 100}%` }} />
        {STEPS.map((st, i) => (
          <div
            key={st.n}
            ref={(el) => {
              stepEls.current[i] = el;
            }}
            className="relative flex min-h-[62vh] items-center"
          >
            <span
              aria-hidden
              className={`absolute -left-[39px] top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border-2 transition-colors ${
                i <= active ? 'border-text-primary bg-text-primary' : 'border-border bg-bg-primary'
              }`}
            />
            <div className={`transition-opacity duration-300 ${i === active ? 'opacity-100' : 'opacity-45'}`}>
              <p className="label-mono">{st.n} · {st.tab}</p>
              <h3 className="display mt-2 text-[48px] leading-[1.02] text-text-primary">{st.title}</h3>
              <p className="mt-3 max-w-md text-[17px] leading-relaxed text-text-secondary">{st.text}</p>
              <Facts items={st.facts} />
            </div>
          </div>
        ))}
      </div>
      <div>
        <div className="sticky top-24 flex min-h-[calc(100vh-8rem)] items-center">
          <div className="w-full">
            <div key={active} className="animate-[fadeIn_.5s_ease-out]">
              <Preview active />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="mx-auto max-w-6xl scroll-mt-16 px-4 pt-16 pb-4 sm:px-6 md:pt-24">
      <Rise>
        <p className="label-mono">How it works</p>
        <h2 id="how-heading" className="display mt-3 max-w-xl text-[40px] leading-[1.02] text-text-primary md:text-[56px]">
          Less re-reading. More remembering.
        </h2>
        <p className="mt-3 max-w-lg text-[17px] leading-relaxed text-text-secondary">
          Three steps, the same every day. Ten minutes on the bus counts.
        </p>
      </Rise>
      <HowItWorksPhone />
      <HowItWorksDesktop />
    </section>
  );
}

/* ── Closing ────────────────────────────────────────────────────────── */

export function ClosingCta() {
  return (
    <section aria-labelledby="cta-heading" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
      <Rise>
        <div className="rounded-[32px] btn-solid px-6 py-12 text-center md:py-16">
          <h2 id="cta-heading" className="display mx-auto max-w-2xl text-[40px] leading-[1.02] md:text-[60px]">
            Your next exam is closer than it looks.
          </h2>
          <p className="mx-auto mt-4 max-w-md opacity-75">Start with five free questions in every subject. No card needed.</p>
          <div className="mt-8 flex justify-center">
            <Link
              href="/signup"
              className="inline-flex min-h-[52px] items-center rounded-xl bg-bg-primary px-6 font-semibold text-text-primary"
            >
              Start MCQs free
            </Link>
          </div>
        </div>
      </Rise>
    </section>
  );
}
