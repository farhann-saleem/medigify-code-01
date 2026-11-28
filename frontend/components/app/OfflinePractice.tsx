'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import Wordmark from '@/components/brand/Wordmark';
import { Explanation, OptionList, QuestionStem } from '@/components/quiz/QuizParts';
import { moduleLabel } from '@/lib/pricing';
import { offlineBankInfo, offlineCatalog, offlineUserId, pickOfflineQuestions, queueWrite } from '@/lib/offlineBank';
import type { MCQ } from '@/lib/types';

/**
 * What the app shows when a page can't load without internet (the service
 * worker falls back to /offline). Runs a simple practice session from the
 * MCQs saved on this phone; answers wait in the outbox until back online.
 */
export default function OfflinePractice() {
  const [info, setInfo] = useState<{ count: number } | null | undefined>(undefined);
  const [modules, setModules] = useState<{ name: string; n: number }[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [questions, setQuestions] = useState<MCQ[] | null>(null);
  const [i, setI] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  useEffect(() => {
    void (async () => {
      setInfo(await offlineBankInfo());
      const rows = await offlineCatalog().catch(() => []);
      const byModule = new Map<string, number>();
      rows.forEach((r) => byModule.set(r.module, (byModule.get(r.module) ?? 0) + r.n));
      setModules([...byModule].map(([name, n]) => ({ name, n })).sort((a, b) => a.name.localeCompare(b.name)));
    })();
  }, []);

  async function start() {
    setQuestions(await pickOfflineQuestions({ modules: picked ? [picked] : [], count: 10 }));
    setI(0);
    setSelected(null);
    setScore(0);
  }

  async function answer(key: string) {
    if (!questions || selected) return;
    const q = questions[i];
    setSelected(key);
    if (key === q.correct_option) setScore((s) => s + 1);
    const userId = await offlineUserId();
    if (userId) {
      void queueWrite('question_attempts', [
        { user_id: userId, question_id: q.id, selected_option: key, is_correct: key === q.correct_option, time_spent_seconds: 0, mode: 'practice' },
      ]).catch(() => {});
    }
  }

  const q = questions?.[i];
  const finished = questions && i >= questions.length;

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col px-4 py-5 sm:px-6">
      <header className="mb-8 flex items-center justify-between">
        <Wordmark />
        <a href="/dashboard" className="text-sm font-semibold text-text-primary underline underline-offset-4">
          Try again online
        </a>
      </header>

      {!questions && (
        <>
          <p className="mb-3 flex items-center gap-2 text-sm text-text-secondary">
            <WifiOff className="h-4 w-4" /> No internet connection
          </p>
          <h1 className="display text-[44px] leading-[1] text-text-primary">You’re offline</h1>
          {info === undefined ? (
            <div className="mt-6 h-24 animate-pulse rounded-2xl bg-bg-surface" />
          ) : info && info.count > 0 ? (
            <>
              <p className="mt-4 text-text-secondary">
                {info.count.toLocaleString()} MCQs are saved on this phone. Practise them now; your answers are sent when you’re back online.
              </p>
              <div className="mt-8 flex flex-wrap gap-2">
                {[{ name: '', n: info.count }, ...modules].map((m) => (
                  <button
                    key={m.name || 'all'}
                    type="button"
                    aria-pressed={(picked ?? '') === m.name}
                    onClick={() => setPicked(m.name || null)}
                    className={`rounded-full border px-3.5 py-2 text-sm font-medium transition-colors ${
                      (picked ?? '') === m.name ? 'btn-solid border-transparent' : 'border-border text-text-primary hover:border-text-secondary'
                    }`}
                  >
                    {m.name ? moduleLabel(m.name) : 'All saved'} <span className="tabular-nums opacity-70">{m.n}</span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={start} className="btn-solid mt-8 min-h-[56px] w-full rounded-2xl text-[16px] font-semibold">
                Practise 10 MCQs
              </button>
            </>
          ) : (
            <p className="mt-4 text-text-secondary">
              No MCQs are saved on this phone yet. Open Medigify once with internet and they download automatically.
            </p>
          )}
        </>
      )}

      {q && !finished && (
        <div>
          <p className="label-mono mb-4 tabular">
            {String(i + 1).padStart(2, '0')} / {String(questions.length).padStart(2, '0')}
          </p>
          <QuestionStem question={q} />
          <OptionList question={q} selected={selected} reveal={!!selected} onSelect={selected ? undefined : answer} />
          {selected && (
            <div className="mt-5 space-y-4">
              <Explanation question={q} selected={selected} />
              <button
                type="button"
                onClick={() => {
                  setI((n) => n + 1);
                  setSelected(null);
                }}
                className="btn-solid min-h-[52px] w-full rounded-2xl font-semibold"
              >
                {i + 1 < questions.length ? 'Next question' : 'See score'}
              </button>
            </div>
          )}
        </div>
      )}

      {finished && (
        <div>
          <h1 className="display text-[44px] text-text-primary">
            {score} / {questions.length}
          </h1>
          <p className="mt-3 text-text-secondary">Saved on this phone. It’s added to your stats when you’re back online.</p>
          <div className="mt-8 flex gap-3">
            <button type="button" onClick={start} className="btn-solid min-h-[52px] flex-1 rounded-2xl font-semibold">
              10 more
            </button>
            <button type="button" onClick={() => setQuestions(null)} className="min-h-[52px] flex-1 rounded-2xl border border-border font-semibold text-text-primary">
              Change module
            </button>
          </div>
          <p className="mt-6 text-sm text-text-secondary">
            Back online? <Link href="/dashboard" className="font-semibold text-text-primary underline underline-offset-4">Open the app</Link>
          </p>
        </div>
      )}
    </div>
  );
}
