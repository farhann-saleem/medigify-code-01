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
  resultId,
}: {
  questions: MCQ[];
  answers: TestAnswer[];
  durationSec: number;
  /** 'saved' | 'anon' (not logged in) | 'failed' (logged in, save error) */
  saved: 'saved' | 'anon' | 'failed';
  /** saved result id — enables "Retake" (same questions) */
  resultId?: string | null;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);

  const byId = new Map(answers.map((a) => [a.question_id, a]));
  const correct = answers.filter((a) => a.correct).length;
  const skipped = answers.filter((a) => !a.selected).length;
  const wrong = answers.length - correct - skipped;
  const pct = answers.length ? Math.round((correct / answers.length) * 100) : 0;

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
      <div className="border-b border-border pb-6">
        <div className="flex items-center justify-between">
          <p className="label-mono">Test result</p>
          <p className="label-mono tabular">{formatClock(durationSec)} min</p>
        </div>
        <p className="display tabular mt-4 text-[128px] leading-[0.8] text-text-primary">
          {pct}
          <span className="ml-1 align-top text-4xl text-text-secondary">%</span>
        </p>
        <p className="display mt-3 text-3xl text-text-primary">
          {correct} of {answers.length} correct
        </p>
        <div className="mt-6 grid grid-cols-3 divide-x divide-border border-y border-border">
          {[
            ['Correct', correct, 'text-success'],
            ['Wrong', wrong, 'text-error'],
            ['Skipped', skipped, 'text-text-primary'],
          ].map(([label, n, color]) => (
            <div key={label as string} className="py-3 text-center">
              <p className={`display tabular text-3xl ${color}`}>{n}</p>
              <p className="label-mono mt-1">{label}</p>
            </div>
          ))}
        </div>
        {saved === 'saved' && wrong + skipped > 0 && (
          <p className="mt-4 text-sm text-text-secondary">Wrong and skipped questions were added to your Cards.</p>
        )}
        {saved === 'anon' && (
          <p className="mt-4 text-sm text-text-secondary">
            <Link href="/login" className="font-semibold text-text-primary underline underline-offset-4">Log in</Link> to save results and build your Cards deck.
          </p>
        )}
        {saved === 'failed' && (
          <p className="mt-4 text-sm text-error">Your result couldn&apos;t be saved (connection problem). Your score above is correct.</p>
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
              filter === t.id ? 'btn-solid border-transparent' : 'border-border text-text-primary'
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
            <li key={q.id} className="overflow-hidden rounded-2xl border border-border">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : q.id)}
                aria-expanded={isOpen}
                className="flex w-full items-start gap-3 p-4 text-left"
              >
                <span className="label-mono tabular mt-1 w-6 shrink-0">{String(n).padStart(2, '0')}</span>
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
        {resultId ? (
          <Link href={`/test/session?retake=${resultId}`} className="flex flex-1">
            <SecondaryButton>Retake</SecondaryButton>
          </Link>
        ) : (
          <Link href="/dashboard" className="flex flex-1">
            <SecondaryButton>Home</SecondaryButton>
          </Link>
        )}
        <Link href="/test" className="flex flex-1"><PrimaryButton>New test</PrimaryButton></Link>
      </BottomBar>
    </div>
  );
}
