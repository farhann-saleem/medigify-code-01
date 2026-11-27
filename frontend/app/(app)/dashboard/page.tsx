'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { DAILY_GOAL, fetchHomeData, peekRunningTest, type HomeData } from '@/lib/home';
import { catalogSubjects, useCatalog } from '@/lib/questions';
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
      <h2 className="display text-[26px] text-text-primary">{children}</h2>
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
        <p className="display mt-1 text-[30px] text-text-primary">{title}</p>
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
    <span className="absolute inset-0 z-10 flex items-center justify-center font-display text-2xl font-bold text-text-primary">A?</span>
  </div>
);
const ArtNumber = ({ n, unit }: { n: string; unit: string }) => (
  <p className="display text-[72px] text-text-primary">
    {n}
    <span className="ml-1 text-lg text-text-secondary">{unit}</span>
  </p>
);

export default function HomePage() {
  const { firstName } = useUser();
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

  const goalLeft = Math.max(0, DAILY_GOAL - today);
  const focus = running
    ? { kicker: 'Unfinished test', title: `${running.answered}/${running.total} answered`, cta: 'Continue test', href: running.url }
    : goalLeft > 0 || !data?.cardsTotal
      ? { kicker: "Today's goal", title: goalLeft > 0 ? `${goalLeft} questions to go` : 'Goal done today', cta: 'Quick quiz', href: QUICK }
      : { kicker: 'Your cards', title: `Revise ${data.cardsTotal} card${data.cardsTotal > 1 ? 's' : ''}`, cta: 'Open cards', href: '/flashcards' };

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-10 sm:px-6">
      {/* Greeting */}
      <p className="label-mono">
        {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}
      </p>
      <h1 className="display mt-1.5 text-[38px] text-text-primary">
        {greeting()}, {firstName || 'Doctor'}.
      </h1>

      {/* Focus + stats */}
      {/* Wait for real numbers before choosing the "do this next" action, so it never flips */}
      {!data && !running ? (
        <div aria-busy="true" aria-label="Loading" className="mt-5 h-[108px] animate-pulse rounded-[28px] bg-bg-surface" />
      ) : (
        <Link href={focus.href} className="btn-solid group mt-5 flex items-center gap-4 rounded-[28px] p-5">
          <div className="flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] opacity-70">{focus.kicker}</p>
            <p className="display mt-1.5 text-[30px]">{focus.title}</p>
          </div>
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-current/25 transition-transform group-hover:translate-x-0.5">
            <ArrowRight className="h-5 w-5" />
          </span>
        </Link>
      )}

      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          ['Streak', data ? String(data.streak) : '', data ? 'days' : ''],
          ['Today', data ? String(today) : '', data ? `/${DAILY_GOAL}` : ''],
          ['Accuracy', !data ? '' : accuracy === null ? '–' : String(accuracy), data && accuracy !== null ? '%' : ''],
        ].map(([label, v, unit]) => (
          <div key={label} className="rounded-2xl border border-border px-3.5 py-3">
            <p className="label-mono">{label}</p>
            <p className="mt-1 min-h-[34px]">
              {!data && <span className="inline-block h-6 w-10 animate-pulse rounded bg-bg-surface" />}
              <span className="display tabular text-[28px] text-text-primary">{v}</span>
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
          {wheel.length ? <SubjectWheel data={wheel} overall={accuracy} /> : <div className="aspect-square animate-pulse rounded-full bg-bg-surface" />}
          <details className="mt-3">
            <summary className="label-mono cursor-pointer py-1">Show as list</summary>
            <div className="mt-2">
              <SubjectMeters data={wheel} />
            </div>
          </details>
        </div>
      </section>

    </div>
  );
}
