'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Lock } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { DAILY_GOAL, fetchHomeData, peekRunningTest, type HomeData } from '@/lib/home';
import { catalogModules, catalogSubjects, useCatalog } from '@/lib/questions';
import { getDaysRemaining } from '@/lib/pricing';
import { formatClock } from '@/lib/tests';
import SubjectWheel, { SubjectMeters, type SubjectDatum } from '@/components/charts/SubjectWheel';

const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
const QUICK = `/practice/session?${q({ subjects: 'all', difficulty: 'all', module: 'all', count: '10' })}`;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function Heading({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h2 className="display text-[32px] text-text-primary">{children}</h2>
      {right}
    </div>
  );
}

/* Card in the style of the reference: art panel on top, label, title, text, footer tag. */
function StudyCard({
  href,
  label,
  title,
  text,
  tag,
  art,
}: {
  href: string;
  label: string;
  title: string;
  text: string;
  tag: string;
  art: React.ReactNode;
}) {
  return (
    <Link href={href} className="group flex w-[78%] max-w-[300px] flex-col rounded-[28px] border border-border bg-bg-surface p-3">
      <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-[20px] bg-bg-primary">
        {art}
        <span className="btn-solid absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full">
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
      <div className="flex flex-1 flex-col px-2 pt-4 pb-1">
        <p className="label-mono">{label}</p>
        <p className="display mt-1 text-[38px] text-text-primary">{title}</p>
        <p className="mt-2 text-sm leading-relaxed text-text-secondary">{text}</p>
        <p className="label-mono mt-auto border-t border-border pt-3">{tag}</p>
      </div>
    </Link>
  );
}

const ArtCards = () => (
  <div className="relative h-20 w-28">
    {[-10, 0, 10].map((r, i) => (
      <span
        key={r}
        className="absolute inset-0 rounded-xl border border-border bg-bg-surface"
        style={{ transform: `rotate(${r}deg) translateY(${(1 - i) * -4}px)`, zIndex: i }}
      />
    ))}
    <span className="absolute inset-0 z-10 flex items-center justify-center font-display text-3xl font-bold text-text-primary">A?</span>
  </div>
);
const ArtNumber = ({ n, unit }: { n: string; unit: string }) => (
  <p className="display text-[84px] text-text-primary">
    {n}
    <span className="ml-1 text-lg text-text-secondary">{unit}</span>
  </p>
);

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

  const catalog = useMemo(() => catalogRows ?? [], [catalogRows]);
  const modules = useMemo(() => catalogModules(catalog), [catalog]);

  const wheel: SubjectDatum[] = useMemo(() => {
    const by = new Map((data?.stats?.by_subject ?? []).map((r) => [r.subject, r]));
    return catalogSubjects(catalog).map((s) => {
      const r = by.get(s.name);
      const total = Number(r?.total ?? 0);
      return {
        subject: s.name,
        accuracy: total ? Math.round((Number(r!.correct) / total) * 100) : null,
        answered: Number(r?.unique_attempted ?? 0),
        available: s.count,
      };
    });
  }, [catalog, data]);

  const total = Number(data?.stats?.total ?? 0);
  const accuracy = total ? Math.round((Number(data?.stats?.correct ?? 0) / total) * 100) : null;
  const today = data?.answeredToday ?? 0;

  const focus = running
    ? { kicker: 'Unfinished test', title: `${running.answered}/${running.total} answered`, cta: 'Continue test', href: running.url }
    : data && data.cardsDue > 0
      ? { kicker: 'Due today', title: `${data.cardsDue} card${data.cardsDue > 1 ? 's' : ''} to review`, cta: 'Review now', href: '/flashcards' }
      : {
          kicker: "Today's goal",
          title: today >= DAILY_GOAL ? 'Goal done today' : `${Math.max(0, DAILY_GOAL - today)} questions to go`,
          cta: 'Quick quiz',
          href: QUICK,
        };

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-10 sm:px-6">
      {/* Greeting */}
      <p className="label-mono">
        {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}
      </p>
      <h1 className="display mt-2 text-[48px] text-text-primary">
        {greeting()}, {firstName || 'Doctor'}.
      </h1>

      {/* Focus + stats */}
      <Link href={focus.href} className="btn-solid group mt-5 flex items-center gap-4 rounded-[28px] p-5">
        <div className="flex-1">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] opacity-70">{focus.kicker}</p>
          <p className="display mt-2 text-[38px]">{focus.title}</p>
        </div>
        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-current/25 transition-transform group-hover:translate-x-0.5">
          <ArrowRight className="h-5 w-5" />
        </span>
      </Link>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          ['Streak', data ? String(data.streak) : '–', 'days'],
          ['Today', data ? String(today) : '–', `/${DAILY_GOAL}`],
          ['Accuracy', accuracy === null ? '–' : String(accuracy), accuracy === null ? '' : '%'],
        ].map(([label, v, unit]) => (
          <div key={label} className="rounded-2xl border border-border px-3.5 py-3">
            <p className="label-mono">{label}</p>
            <p className="mt-1">
              <span className="display tabular text-[34px] text-text-primary">{v}</span>
              <span className="ml-0.5 text-xs text-text-secondary">{unit}</span>
            </p>
          </div>
        ))}
      </div>

      {/* Start: swipeable cards */}
      <section className="mt-9">
        <Heading right={<span className="label-mono">Swipe →</span>}>Start studying</Heading>
        <div className="swipe-row">
          <StudyCard href="/practice" label="Practice" title="Flashcards" text="Flip cards built from past papers. Learn a topic fast." tag="Learn" art={<ArtCards />} />
          <StudyCard href={QUICK} label="Practice" title="Quick quiz" text="Ten questions with the answer and the reason right away." tag="Instant feedback" art={<ArtNumber n="10" unit="Qs" />} />
          <StudyCard href="/test" label="Test" title="Timed test" text="One minute per question. Results only after you submit." tag="Exam mode" art={<ArtNumber n="1:00" unit="/q" />} />
        </div>
      </section>

      {/* Subjects wheel */}
      <section className="mt-8">
        <Heading right={<span className="label-mono">Accuracy %</span>}>Your subjects</Heading>
        <div className="rounded-[28px] border border-border p-4">
          {wheel.length ? <SubjectWheel data={wheel} /> : <div className="aspect-square animate-pulse rounded-full bg-bg-surface" />}
          <details className="mt-3">
            <summary className="label-mono cursor-pointer py-1">Show as list</summary>
            <div className="mt-2">
              <SubjectMeters data={wheel} />
            </div>
          </details>
        </div>
      </section>

      {/* Keep going: last test + modules */}
      <section className="mt-8">
        <Heading>Keep going</Heading>
        <div className="swipe-row">
          <Link
            href={data?.lastTest ? `/test/result/${data.lastTest.id}` : '/test'}
            className="flex w-[62%] max-w-[240px] flex-col rounded-[28px] border border-border bg-bg-surface p-5"
          >
            <p className="label-mono">Last test</p>
            {data?.lastTest ? (
              <>
                <p className="display tabular mt-3 text-[64px] text-text-primary">
                  {Math.round((data.lastTest.correct_count / data.lastTest.question_count) * 100)}
                  <span className="text-2xl text-text-secondary">%</span>
                </p>
                <p className="mt-auto pt-3 text-sm text-text-secondary">
                  {data.lastTest.correct_count}/{data.lastTest.question_count} · {formatClock(data.lastTest.duration_seconds)} min · Review
                </p>
              </>
            ) : (
              <>
                <p className="display mt-3 text-[36px] text-text-primary">No tests yet</p>
                <p className="mt-auto pt-3 text-sm text-text-secondary">Take your first one →</p>
              </>
            )}
          </Link>

          {modules.map((m) => {
            const owned = purchasedModules.includes(m.name);
            const exp = modulesExpiry[m.name];
            return (
              <Link
                key={m.name}
                href={owned ? `/practice` : '/pricing'}
                className={`flex w-[52%] max-w-[200px] flex-col rounded-[28px] border p-5 ${owned ? 'border-border bg-bg-surface' : 'border-dashed border-border'}`}
              >
                <p className="label-mono">{owned ? 'Module' : 'Locked'}</p>
                <p className={`display mt-3 text-[28px] ${owned ? 'text-text-primary' : 'text-text-secondary'}`}>
                  {m.name.replace(' Module', '').replace(' and ', ' & ')}
                </p>
                <p className="label-mono mt-auto flex items-center gap-1.5 pt-4">
                  {owned ? (exp ? `${getDaysRemaining(exp)} days left` : 'Owned') : (
                    <>
                      <Lock className="h-3 w-3" /> {isPremium ? '' : 'Unlock'}
                    </>
                  )}
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
