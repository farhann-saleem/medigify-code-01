import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

/* Editorial landing sections — two-tone, condensed caps, mono labels, hairlines. */

function MonoRow({ left, right }: { left: string; right: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border pb-3">
      <span className="label-mono">{left}</span>
      <span className="label-mono">{right}</span>
    </div>
  );
}

export function EditorialHero() {
  return (
    <section aria-labelledby="hero-heading" className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6 md:pt-14 md:pb-20">
      <MonoRow left="Medical exam prep · Pakistan" right="UHS · NUMS" />

      <div className="mt-8 grid items-end gap-10 md:grid-cols-[1.25fr_1fr]">
        <div>
          <h1 id="hero-heading" className="display text-[64px] text-text-primary sm:text-[88px] md:text-[112px]">
            One
            <br />
            question
            <br />
            at a time.
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-text-secondary md:text-lg">
            Past-paper MCQs, flashcards that bring back what you miss, and timed tests that feel like the
            real exam. Built for Pakistani medical students.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className="btn-solid inline-flex min-h-[52px] items-center gap-2 rounded-xl px-6 font-semibold">
              Start free <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              href="/practice"
              className="inline-flex min-h-[52px] items-center rounded-xl border border-border px-6 font-semibold text-text-primary hover:bg-bg-surface-hover"
            >
              Try a question
            </Link>
          </div>
        </div>

        {/* Poster card */}
        <div className="relative">
          <div aria-hidden className="absolute inset-0 translate-x-3 translate-y-3 rounded-[24px] border border-border" />
          <div className="relative rounded-[24px] btn-solid p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] opacity-70">Physiology</span>
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] opacity-70">04 / 20</span>
            </div>
            <p className="mt-6 text-xl font-medium leading-snug">
              The SA node is supplied by which artery in most people?
            </p>
            <ul className="mt-5 space-y-2 border-t border-current/20 pt-4 text-[15px]">
              {['Left circumflex', 'LAD', 'Right coronary', 'Posterior descending'].map((o, i) => (
                <li key={o} className={`flex gap-3 ${i === 2 ? 'font-semibold' : 'opacity-60'}`}>
                  <span className="font-mono text-xs uppercase">{'abcd'[i]}</span> {o}
                </li>
              ))}
            </ul>
            <p className="display mt-6 text-5xl">Right coronary.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function NumbersStrip() {
  const items = [
    ['10,000+', 'Past-paper MCQs'],
    ['5', 'System modules'],
    ['1 min', 'Per test question'],
  ];
  return (
    <section aria-label="Medigify in numbers" className="border-y border-border">
      <div className="mx-auto grid max-w-6xl grid-cols-3 divide-x divide-border px-0 sm:px-6">
        {items.map(([n, l]) => (
          <div key={l} className="px-3 py-6 text-center md:py-10">
            <p className="display tabular text-4xl text-text-primary md:text-7xl">{n}</p>
            <p className="label-mono mt-2">{l}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function HowItWorksEditorial() {
  const steps = [
    ['01', 'Pick a focus', 'Module, subject, difficulty. Five questions or sixty.'],
    ['02', 'Learn or test', 'Flip flashcards to learn, quiz for instant answers, or sit a timed test.'],
    ['03', 'Fix mistakes', 'Every wrong answer lands in your Cards and comes back until you know it.'],
  ];
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
      <MonoRow left="How it works" right="03 steps" />
      <h2 id="how-heading" className="display mt-8 text-5xl text-text-primary md:text-7xl">
        Study less.
        <br />
        Remember more.
      </h2>
      <ol className="mt-10 border-t border-border">
        {steps.map(([n, t, d]) => (
          <li key={n} className="grid grid-cols-[3rem_1fr] gap-4 border-b border-border py-6 md:grid-cols-[6rem_1fr_1.2fr] md:items-baseline">
            <span className="label-mono">{n}</span>
            <h3 className="display text-3xl text-text-primary md:text-4xl">{t}</h3>
            <p className="col-start-2 text-text-secondary md:col-start-3">{d}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function FeatureTiles() {
  const tiles = [
    { k: 'Practice', t: 'Flashcards that flip', d: 'Built from real past-paper questions, with the reason behind every answer.', solid: true },
    { k: 'Test', t: 'Exam conditions', d: 'One minute per question. Answers only after you submit.', solid: false },
    { k: 'Cards', t: 'Your mistakes, on repeat', d: 'Spaced repetition brings weak questions back right before you forget.', solid: false },
    { k: 'Phone', t: 'Works like an app', d: 'Add to home screen. Fast on slow networks. No app store.', solid: true, href: '/pwa-guide' },
  ];
  return (
    <section id="features" aria-labelledby="features-heading" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
      <h2 id="features-heading" className="sr-only">Features</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {tiles.map((x) => {
          const body = (
            <>
              <div className="flex items-center justify-between">
                <span className={`font-mono text-[11px] uppercase tracking-[0.08em] ${x.solid ? 'opacity-70' : 'text-text-secondary'}`}>{x.k}</span>
                {x.href && <ArrowUpRight className="h-5 w-5" />}
              </div>
              <p className="display mt-16 text-4xl md:mt-24 md:text-5xl">{x.t}</p>
              <p className={`mt-3 max-w-sm text-sm leading-relaxed ${x.solid ? 'opacity-75' : 'text-text-secondary'}`}>{x.d}</p>
            </>
          );
          const cls = `block rounded-[24px] p-6 ${x.solid ? 'btn-solid' : 'border border-border text-text-primary'}`;
          return x.href ? (
            <Link key={x.k} href={x.href} className={cls}>
              {body}
            </Link>
          ) : (
            <div key={x.k} className={cls}>
              {body}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function FinalCTAEditorial() {
  return (
    <section aria-labelledby="cta-heading" className="border-t border-border">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <h2 id="cta-heading" className="display text-[56px] text-text-primary md:text-[120px]">
          Your exam
          <br />
          won&apos;t wait.
        </h2>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link href="/signup" className="btn-solid inline-flex min-h-[52px] items-center gap-2 rounded-xl px-6 font-semibold">
            Create free account <ArrowRight className="h-5 w-5" />
          </Link>
          <span className="label-mono">Free to start · No card needed</span>
        </div>
      </div>
    </section>
  );
}
