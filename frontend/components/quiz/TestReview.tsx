'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Flag } from 'lucide-react';
import type { MCQ } from '@/lib/types';
import type { TestAnswer } from '@/lib/tests';
import { formatClock } from '@/lib/tests';
import { BottomBar, Explanation, OptionList, PrimaryButton, SecondaryButton } from './QuizParts';

type Filter = 'all' | 'wrong' | 'flagged';

export default function TestReview({
  questions,
  answers,
  durationSec,
  saved,
}: {
  questions: MCQ[];
  answers: TestAnswer[];
  durationSec: number;
  /** 'saved' | 'anon' (not logged in) | 'failed' (logged in, save error) */
  saved: 'saved' | 'anon' | 'failed';
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);

  const byId = new Map(answers.map((a) => [a.question_id, a]));
  const correct = answers.filter((a) => a.correct).length;
  const skipped = answers.filter((a) => !a.selected).length;
  const wrong = answers.length - correct - skipped;
  const pct = answers.length ? Math.round((correct / answers.length) * 100) : 0;
  const scoreColor = pct >= 70 ? 'text-success' : pct >= 50 ? 'text-warning' : 'text-error';

  const shown = questions.filter((q) => {
    const a = byId.get(q.id);
    if (filter === 'wrong') return !a?.correct;
    if (filter === 'flagged') return a?.flagged;
    return true;
  });

  const tabs: { id: Filter; label: string; n: number }[] = [
    { id: 'all', label: 'All', n: questions.length },
    { id: 'wrong', label: 'Wrong', n: wrong + skipped },
    { id: 'flagged', label: 'Flagged', n: answers.filter((a) => a.flagged).length },
  ];

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-32 sm:px-6 md:pb-12">
      <div className="rounded-2xl border border-border bg-bg-surface p-5 text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-text-secondary">Your score</p>
        <p className={`mt-1 font-heading text-5xl font-bold tabular-nums ${scoreColor}`}>{pct}%</p>
        <p className="mt-1 text-sm text-text-secondary">
          {correct} of {answers.length} correct · {formatClock(durationSec)} min
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
          <div className="rounded-lg bg-success/10 py-2"><p className="font-bold text-success">{correct}</p><p className="text-xs text-text-secondary">Correct</p></div>
          <div className="rounded-lg bg-error/10 py-2"><p className="font-bold text-error">{wrong}</p><p className="text-xs text-text-secondary">Wrong</p></div>
          <div className="rounded-lg bg-bg-primary py-2"><p className="font-bold text-text-primary">{skipped}</p><p className="text-xs text-text-secondary">Skipped</p></div>
        </div>
        {saved === 'saved' && wrong + skipped > 0 && (
          <p className="mt-3 text-xs text-text-secondary">Wrong and skipped questions were added to your Cards.</p>
        )}
        {saved === 'anon' && (
          <p className="mt-3 text-xs text-text-secondary">
            <Link href="/login" className="font-semibold text-accent">Log in</Link> to save results and build your Cards deck.
          </p>
        )}
        {saved === 'failed' && (
          <p className="mt-3 text-xs text-error">Your result couldn&apos;t be saved (connection problem). Your score above is correct.</p>
        )}
      </div>

      <div className="mt-6 mb-3 flex gap-2" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={filter === t.id}
            onClick={() => setFilter(t.id)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${
              filter === t.id ? 'border-accent bg-accent text-white' : 'border-border bg-bg-surface text-text-primary'
            }`}
          >
            {t.label} <span className="opacity-70">{t.n}</span>
          </button>
        ))}
      </div>

      <ul className="space-y-2">
        {shown.map((q) => {
          const a = byId.get(q.id);
          const n = questions.indexOf(q) + 1;
          const status = !a?.selected ? 'Skipped' : a.correct ? 'Correct' : 'Wrong';
          const statusColor = !a?.selected ? 'text-text-secondary' : a.correct ? 'text-success' : 'text-error';
          const isOpen = open === q.id;
          return (
            <li key={q.id} className="overflow-hidden rounded-xl border border-border bg-bg-surface">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : q.id)}
                aria-expanded={isOpen}
                className="flex w-full items-start gap-3 p-4 text-left"
              >
                <span className="mt-0.5 w-6 shrink-0 text-sm font-semibold tabular-nums text-text-secondary">{n}</span>
                <span className="flex-1">
                  <span className="line-clamp-2 text-[15px] text-text-primary">{q.statement}</span>
                  <span className={`mt-1 flex items-center gap-2 text-xs font-semibold ${statusColor}`}>
                    {status}
                    {a?.flagged && <Flag className="h-3 w-3 text-warning" />}
                  </span>
                </span>
                <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-text-secondary transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="space-y-3 border-t border-border p-4">
                  <OptionList question={q} selected={a?.selected} reveal />
                  <Explanation question={q} selected={a?.selected} />
                </div>
              )}
            </li>
          );
        })}
        {!shown.length && <li className="py-8 text-center text-sm text-text-secondary">Nothing here.</li>}
      </ul>

      <BottomBar>
        <Link href="/dashboard" className="flex flex-1"><SecondaryButton>Home</SecondaryButton></Link>
        <Link href="/test" className="flex flex-1"><PrimaryButton>New test</PrimaryButton></Link>
      </BottomBar>
    </div>
  );
}
