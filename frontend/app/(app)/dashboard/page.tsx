'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Lock } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { DAILY_GOAL, fetchHomeData, peekRunningTest, type HomeData } from '@/lib/home';
import { catalogModules, useCatalog } from '@/lib/questions';
import { getDaysRemaining } from '@/lib/pricing';
import { formatClock } from '@/lib/tests';

const q = (o: Record<string, string>) => new URLSearchParams(o).toString();

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function SectionLabel({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h2 className="label-mono">{children}</h2>
      {right}
    </div>
  );
}

export default function HomePage() {
  const { firstName, purchasedModules, modulesExpiry, isPremium } = useUser();
  const { rows: catalogRows } = useCatalog();
  const [data, setData] = useState<HomeData | null>(null);
  const [running, setRunning] = useState<ReturnType<typeof peekRunningTest>>(null);

  useEffect(() => {
    let alive = true;
    void Promise.resolve().then(() => alive && setRunning(peekRunningTest()));
    fetchHomeData().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);

  const modules = useMemo(() => catalogModules(catalogRows ?? []), [catalogRows]);

  const weak = useMemo(() => {
    const rows = data?.stats?.by_subject ?? [];
    return rows
      .filter((r) => Number(r.total) >= 3)
      .map((r) => ({ subject: r.subject, acc: Math.round((Number(r.correct) / Number(r.total)) * 100), n: Number(r.total) }))
      .sort((a, b) => a.acc - b.acc)
      .slice(0, 3);
  }, [data]);

  const total = Number(data?.stats?.total ?? 0);
  const accuracy = total ? Math.round((Number(data?.stats?.correct ?? 0) / total) * 100) : null;
  const today = data?.answeredToday ?? 0;
  const goalPct = Math.min(100, Math.round((today / DAILY_GOAL) * 100));

  // ── The one thing to do next ──
  const focus = running
    ? {
        kicker: 'Unfinished test',
        title: `${running.answered} of ${running.total} answered`,
        cta: 'Continue test',
        href: running.url,
      }
    : data && data.cardsDue > 0
      ? {
          kicker: 'Cards due today',
          title: `${data.cardsDue} card${data.cardsDue > 1 ? 's' : ''} to review`,
          cta: 'Review now',
          href: '/flashcards',
        }
      : {
          kicker: "Today's goal",
          title: today >= DAILY_GOAL ? 'Goal done. Keep the edge.' : `${Math.max(0, DAILY_GOAL - today)} questions to go`,
          cta: 'Start a quick quiz',
          href: `/practice/session?${q({ subjects: 'all', difficulty: 'all', module: 'all', count: '10' })}`,
        };

  const now = new Date();
  const dateLabel = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-10 sm:px-6 md:max-w-5xl">
      {/* Greeting */}
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="label-mono mb-2">{dateLabel}</p>
          <h1 className="display text-[44px] text-text-primary md:text-6xl">
            {greeting()},
            <br />
            {firstName || 'Doctor'}.
          </h1>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[1.3fr_1fr]">
        {/* Focus card: solid, inverted */}
        <Link
          href={focus.href}
          className="group flex flex-col justify-between rounded-2xl btn-solid p-5 md:min-h-[220px]"
        >
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] opacity-70">{focus.kicker}</p>
          <p className="display mt-6 text-[40px] md:text-5xl">{focus.title}</p>
          <span className="mt-6 flex items-center justify-between border-t border-current/20 pt-4 text-sm font-semibold">
            {focus.cta}
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </span>
        </Link>

        {/* Stats strip */}
        <div className="grid grid-cols-3 divide-x divide-border rounded-2xl border border-border md:grid-cols-1 md:divide-x-0 md:divide-y">
          {[
            { label: 'Streak', value: data ? String(data.streak) : '–', unit: data?.streak === 1 ? 'day' : 'days' },
            { label: 'Today', value: data ? String(today) : '–', unit: `/ ${DAILY_GOAL}` },
            { label: 'Accuracy', value: accuracy === null ? '–' : String(accuracy), unit: accuracy === null ? '' : '%' },
          ].map((s) => (
            <div key={s.label} className="p-4 md:flex md:items-baseline md:justify-between">
              <p className="label-mono">{s.label}</p>
              <p className="mt-2 md:mt-0">
                <span className="display tabular text-4xl text-text-primary">{s.value}</span>
                <span className="ml-1 text-xs text-text-secondary">{s.unit}</span>
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Daily goal bar */}
      <div className="mt-4">
        <div className="h-1 w-full rounded-full bg-border">
          <div className="h-1 rounded-full bg-text-primary transition-all duration-500" style={{ width: `${goalPct}%` }} />
        </div>
      </div>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        {/* Modes: numbered editorial list */}
        <section>
          <SectionLabel>Study</SectionLabel>
          <ul className="divide-y divide-border border-y border-border">
            {[
              { n: '01', title: 'Flashcards', sub: 'Flip and learn a topic', href: '/practice' },
              { n: '02', title: 'Quick quiz', sub: '10 questions, instant answers', href: `/practice/session?${q({ subjects: 'all', difficulty: 'all', module: 'all', count: '10' })}` },
              { n: '03', title: 'Timed test', sub: 'Exam conditions, results at the end', href: '/test' },
            ].map((m) => (
              <li key={m.n}>
                <Link href={m.href} className="group flex items-center gap-4 py-4">
                  <span className="label-mono w-6">{m.n}</span>
                  <span className="flex-1">
                    <span className="display block text-2xl text-text-primary">{m.title}</span>
                    <span className="block text-sm text-text-secondary">{m.sub}</span>
                  </span>
                  <ArrowUpRight className="h-5 w-5 text-text-secondary transition-colors group-hover:text-text-primary" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Weak spots */}
        <section>
          <SectionLabel>Weak spots</SectionLabel>
          {weak.length ? (
            <ul className="divide-y divide-border border-y border-border">
              {weak.map((w) => (
                <li key={w.subject}>
                  <Link
                    href={`/practice/session?${q({ subjects: w.subject, difficulty: 'all', module: 'all', count: '10' })}`}
                    className="group flex items-center gap-4 py-4"
                  >
                    <span className="display tabular w-16 text-3xl text-text-primary">{w.acc}%</span>
                    <span className="flex-1">
                      <span className="block font-medium text-text-primary">{w.subject}</span>
                      <span className="block text-xs text-text-secondary">{w.n} answered · tap to drill</span>
                    </span>
                    <ArrowRight className="h-4 w-4 text-text-secondary group-hover:text-text-primary" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="border-y border-border py-6 text-sm text-text-secondary">
              Answer a few questions in different subjects and your weakest ones show up here.
            </p>
          )}
        </section>

        {/* Last test */}
        <section>
          <SectionLabel right={<Link href="/test" className="label-mono hover:!text-text-primary">New test →</Link>}>
            Last test
          </SectionLabel>
          {data?.lastTest ? (
            <Link href={`/test/result/${data.lastTest.id}`} className="flex items-end justify-between border-y border-border py-5">
              <span>
                <span className="display tabular block text-6xl text-text-primary">
                  {Math.round((data.lastTest.correct_count / data.lastTest.question_count) * 100)}%
                </span>
                <span className="mt-1 block text-sm text-text-secondary">
                  {data.lastTest.correct_count}/{data.lastTest.question_count} correct · {formatClock(data.lastTest.duration_seconds)} min
                </span>
              </span>
              <span className="label-mono">
                {new Date(data.lastTest.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · Review
              </span>
            </Link>
          ) : (
            <p className="border-y border-border py-6 text-sm text-text-secondary">No tests yet. A 10-question test takes 10 minutes.</p>
          )}
        </section>

        {/* Modules */}
        <section>
          <SectionLabel right={!isPremium ? <Link href="/pricing" className="label-mono hover:!text-text-primary">Unlock →</Link> : undefined}>
            Modules
          </SectionLabel>
          <ul className="divide-y divide-border border-y border-border">
            {modules.map((m) => {
              const owned = purchasedModules.includes(m.name);
              const exp = modulesExpiry[m.name];
              return (
                <li key={m.name} className="flex items-center gap-3 py-3.5">
                  {!owned && <Lock className="h-3.5 w-3.5 text-text-secondary" />}
                  <span className={`flex-1 font-medium ${owned ? 'text-text-primary' : 'text-text-secondary'}`}>
                    {m.name.replace(' Module', '')}
                  </span>
                  <span className="label-mono tabular">
                    {owned ? (exp ? `${getDaysRemaining(exp)}d left` : 'Owned') : `${m.count} MCQs`}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
