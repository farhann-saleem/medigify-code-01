'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@/hooks/useUser';
import type { MCQ } from '@/lib/types';
import { CardFront } from '@/components/quiz/FlashFaces';
import SubjectWheel, { type SubjectDatum } from '@/components/charts/SubjectWheel';
import StartCta from './StartCta';
import { LoginButton } from '@/components/auth/LoginModal';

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
  {
    id: 's4',
    statement: 'Which drug is the first-line treatment for anaphylaxis?',
    options: { a: 'Oral antihistamine', b: 'IV hydrocortisone', c: 'IM adrenaline', d: 'Nebulised salbutamol' },
    correct_option: 'c',
    explanation: { c: 'Intramuscular adrenaline (epinephrine) reverses airway oedema and shock; give it first.' },
    subject: 'Pharmacology',
    topic: 'Emergency drugs',
    tags: [],
    year: null,
    academic_year: 2,
    difficulty: 'easy',
    module: 'Cardiovascular Module',
  },
  {
    id: 's5',
    statement: 'Which cells are the hallmark of chronic inflammation?',
    options: { a: 'Neutrophils', b: 'Macrophages and lymphocytes', c: 'Eosinophils', d: 'Platelets' },
    correct_option: 'b',
    explanation: { b: 'Chronic inflammation is dominated by macrophages, lymphocytes and plasma cells.' },
    subject: 'Pathology',
    topic: 'Inflammation',
    tags: [],
    year: null,
    academic_year: 2,
    difficulty: 'moderate',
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

/** Kinetic text: each word rises into place, one after another (CSS only). */
function Kinetic({ text, delay = 0, step = 90 }: { text: string; delay?: number; step?: number }) {
  const words = text.split(' ');
  return (
    <>
      {words.map((w, i) => (
        <span key={i}>
          <span className="kinetic-word">
            <span style={{ animationDelay: `${delay + i * step}ms` }}>{w}</span>
          </span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </>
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

/**
 * Hero card loop: the front card swipes out to the left while the next card
 * slides in from the right — quick and endless.
 * Slots: -2 gone left · -1 left · 0 front · 1 right · 2 waiting (hidden).
 */
const SLOT: Record<number, { t: string; o: number; z: number }> = {
  [-2]: { t: 'translateX(calc(-50% - 120%)) translateY(40px) rotate(-18deg) scale(0.85)', o: 0, z: 0 },
  [-1]: { t: 'translateX(calc(-50% - 56%)) translateY(28px) rotate(-9deg) scale(0.92)', o: 1, z: 1 },
  [0]: { t: 'translateX(-50%) translateY(0) rotate(0deg) scale(1)', o: 1, z: 3 },
  [1]: { t: 'translateX(calc(-50% + 56%)) translateY(28px) rotate(9deg) scale(0.92)', o: 1, z: 2 },
  [2]: { t: 'translateX(calc(-50% + 110%)) translateY(40px) rotate(16deg) scale(0.85)', o: 0, z: 0 },
};

function HeroDeck() {
  const reduced = usePrefersReducedMotion();
  const [front, setFront] = useState(0);
  const n = SAMPLE.length;

  useEffect(() => {
    if (reduced) return;
    const t = window.setInterval(() => setFront((f) => (f + 1) % n), 1900);
    return () => window.clearInterval(t);
  }, [reduced, n]);

  return (
    <div aria-hidden className="relative mx-auto h-[410px] w-full max-w-[520px] select-none overflow-hidden [contain:paint]">
      {SAMPLE.map((q, i) => {
        // signed distance from the front card, wrapped into -2..2
        let o = (i - front + n) % n;
        if (o > 2) o -= n;
        const slot = SLOT[o] ?? SLOT[2];
        // The jump from "gone left" back to "waiting right" happens invisibly (opacity 0 both ends).
        const wrapping = o === 2;
        return (
          <div
            key={q.id}
            className={`absolute left-1/2 top-4 h-[360px] w-[min(68vw,280px)] ${wrapping ? '' : 'transition-[transform,opacity] duration-[520ms] ease-[cubic-bezier(.7,0,.25,1)]'}`}
            style={{ transform: slot.t, opacity: slot.o, zIndex: slot.z }}
          >
            <CardFront q={q} position={i + 1} hint={false} />
          </div>
        );
      })}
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
          <h1 id="hero-heading" aria-label="Ace Your Medical Exams, One Question at a Time" className="display mt-4 text-[42px] leading-[1.04] text-text-primary [text-wrap:balance] sm:text-[60px] md:text-[70px]">
            <span aria-hidden>
              <Kinetic text="Ace Your Medical Exams," delay={120} />
              <br />
              <span className="text-text-secondary">
                <Kinetic text="One Question at a Time" delay={520} step={110} />
              </span>
            </span>
          </h1>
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

function CardsPreview() {
  return (
    <div className="rounded-[28px] border border-border bg-bg-surface p-4">
      <SubjectWheel data={WHEEL_FULL} overall={67} animateIn />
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
  },
  {
    n: '02',
    tab: 'Practise',
    title: 'Flip, quiz or sit a test',
    text: 'Flashcards to learn, a quiz for instant answers, or a timed test that shows results only after you submit.',
    facts: ['Every option explained', '1 min per question', 'Results saved'],
  },
  {
    n: '03',
    tab: 'Review',
    title: 'Watch weak spots close',
    text: 'Every question you miss becomes a card you can flip later. Your subject wheel shows where to focus next.',
    facts: ['Mistakes saved', 'Retake any test', 'Accuracy per subject'],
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

/** Tracks how far the user has scrolled through a list of steps. */
function useStepScroll(count: number) {
  const [active, setActive] = useState(0);
  const [reached, setReached] = useState(-1);
  const [progress, setProgress] = useState(0);
  const stepEls = useRef<(HTMLDivElement | HTMLLIElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement | HTMLOListElement>(null);

  useEffect(() => {
    // Only a few elements to measure, so measuring on every scroll event is cheap.
    const update = () => {
      const mid = window.innerHeight * 0.55;
      let best = 0;
      let bestD = Infinity;
      let last = -1;
      stepEls.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const c = r.top + Math.min(r.height / 2, 60);
        if (c < mid) last = i;
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      setActive(best);
      setReached(last);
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
  }, [count]);

  return { active, reached, progress, stepEls, listRef };
}

/** Numbered dot on the rail: fills + pops when reached, pulses while current. */
function StepDot({ n, reached, current, className = '' }: { n: string; reached: boolean; current: boolean; className?: string }) {
  return (
    <span aria-hidden className={`absolute flex items-center justify-center ${className}`}>
      {current && <span className="step-ring absolute inset-0 rounded-full bg-text-primary" />}
      <span
        key={reached ? 'on' : 'off'}
        className={`relative flex h-9 w-9 items-center justify-center rounded-full border-2 font-mono text-[11px] font-medium transition-colors duration-300 ${
          reached ? 'step-pop border-text-primary bg-text-primary text-bg-primary' : 'border-border bg-bg-primary text-text-secondary'
        }`}
      >
        {n}
      </span>
    </span>
  );
}

/* Desktop: steps with a progress rail on the left, the subject wheel pinned on the right. */
function StepsWithRail() {
  const { active, reached, progress, stepEls, listRef } = useStepScroll(STEPS.length);
  return (
    <div ref={listRef as React.RefObject<HTMLDivElement>} className="relative pl-14">
      <span aria-hidden className="absolute left-[17px] top-0 h-full w-[2px] bg-border" />
      <span aria-hidden className="absolute left-[17px] top-0 w-[2px] bg-text-primary transition-[height] duration-150" style={{ height: `${progress * 100}%` }} />
      {STEPS.map((st, i) => (
        <div
          key={st.n}
          ref={(el) => {
            stepEls.current[i] = el;
          }}
          className="relative flex min-h-[44vh] items-center"
        >
          <StepDot n={st.n} reached={i <= reached} current={i === active} className="-left-14 top-1/2 h-9 w-9 -translate-y-1/2" />
          <div className={`transition-opacity duration-300 ${i === active ? 'opacity-100' : 'opacity-45'}`}>
            <p className="label-mono">{st.tab}</p>
            <h3 className="display mt-2 text-[44px] leading-[1.02] text-text-primary">{st.title}</h3>
            <p className="mt-3 max-w-md text-[17px] leading-relaxed text-text-secondary">{st.text}</p>
            <Facts items={st.facts} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* Phone: compact numbered steps (no scroll story), then the wheel once. */
function StepsCompact() {
  const { active, reached, progress, stepEls, listRef } = useStepScroll(STEPS.length);
  return (
    <ol ref={listRef as React.RefObject<HTMLOListElement>} className="relative mt-8 space-y-8 pl-14">
      <span aria-hidden className="absolute left-[17px] top-2 bottom-2 w-[2px] bg-border" />
      <span aria-hidden className="absolute left-[17px] top-2 w-[2px] bg-text-primary transition-[height] duration-150" style={{ height: `calc(${progress * 100}% - 16px)` }} />
      {STEPS.map((st, i) => (
        <li
          key={st.n}
          ref={(el) => {
            stepEls.current[i] = el;
          }}
          className="relative"
        >
          <StepDot n={st.n} reached={i <= reached} current={i === active && i <= reached} className="-left-14 top-0 h-9 w-9" />
          <h3 className={`display text-[26px] leading-[1.05] transition-colors duration-300 ${i <= reached ? 'text-text-primary' : 'text-text-secondary'}`}>
            {st.title}
          </h3>
          <p className="mt-1.5 text-[15px] leading-relaxed text-text-secondary">{st.text}</p>
        </li>
      ))}
    </ol>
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

      <div className="md:hidden">
        <StepsCompact />
        <div className="mt-8">
          <CardsPreview />
        </div>
      </div>

      <div className="hidden md:grid md:grid-cols-[1fr_1fr] md:gap-16">
        <StepsWithRail />
        <div>
          <div className="sticky top-24 flex min-h-[calc(100vh-8rem)] items-center">
            <div className="w-full">
              <CardsPreview />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Closing ────────────────────────────────────────────────────────── */

export function ClosingCta() {
  const { user, isLoading } = useUser();
  const loggedIn = !isLoading && !!user;
  const cls = 'inline-flex min-h-[52px] items-center rounded-xl bg-bg-primary px-6 font-semibold text-text-primary';
  return (
    <section aria-labelledby="cta-heading" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
      <Rise>
        <div className="rounded-[32px] btn-solid px-6 py-12 text-center md:py-16">
          <h2 id="cta-heading" className="display mx-auto max-w-2xl text-[40px] leading-[1.02] md:text-[60px]">
            Your next exam is closer than it looks.
          </h2>
          <p className="mx-auto mt-4 max-w-md opacity-75">Start with five free questions in every subject. No card needed.</p>
          <div className="mt-8 flex justify-center">
            {loggedIn ? (
              <Link href="/dashboard" className={cls}>
                Start MCQs
              </Link>
            ) : (
              <LoginButton className={cls}>Start MCQs free</LoginButton>
            )}
          </div>
        </div>
      </Rise>
    </section>
  );
}
