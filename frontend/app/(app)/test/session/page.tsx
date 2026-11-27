'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Clock, Flag, LayoutGrid, X } from 'lucide-react';
import { queryToChoice } from '@/components/quiz/SessionSetup';
import { BottomBar, OptionList, PrimaryButton, QuestionStem, SecondaryButton } from '@/components/quiz/QuizParts';
import TestReview from '@/components/quiz/TestReview';
import { pickPracticeQuestions } from '@/lib/questions';
import {
  SECONDS_PER_QUESTION,
  clearRunningTest,
  formatClock,
  loadRunningTest,
  saveRunningTest,
  scoreTest,
  submitTest,
  fetchTestResult,
  type RunningTest,
  type TestAnswer,
} from '@/lib/tests';
import { useUser } from '@/hooks/useUser';

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-2xl px-4 py-16 text-center">{children}</div>;
}

function TestRunner() {
  const sp = useSearchParams();
  const paramsKey = sp.toString();
  const { user } = useUser();

  const [test, setTest] = useState<RunningTest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [gridOpen, setGridOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [result, setResult] = useState<{ answers: TestAnswer[]; durationSec: number; saved: 'saved' | 'anon' | 'failed'; id: string | null } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittedRef = useRef(false);

  // Load: resume a running test, or start a new one.
  useEffect(() => {
    let alive = true;
    void (async () => {
      const resumed = loadRunningTest(paramsKey);
      if (resumed) {
        if (alive) setTest(resumed);
        return;
      }
      try {
        const sp = new URLSearchParams(paramsKey);
        const retakeId = sp.get('retake');
        // Retake = the exact same questions as an earlier test, fresh timer.
        const questions = retakeId
          ? ((await fetchTestResult(retakeId))?.questions ?? [])
          : await pickPracticeQuestions(queryToChoice(sp));
        if (!alive) return;
        const t: RunningTest = {
          paramsKey,
          questions,
          answers: {},
          flagged: [],
          index: 0,
          startedAt: Date.now(),
          timeLimitSec: questions.length * SECONDS_PER_QUESTION,
        };
        saveRunningTest(t);
        setTest(t);
      } catch {
        if (alive) setError('Could not load the test. Check your connection.');
      }
    })();
    return () => {
      alive = false;
    };
  }, [paramsKey]);

  // Clock
  useEffect(() => {
    if (!test || result) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [test, result]);

  const update = useCallback((patch: Partial<RunningTest>) => {
    setTest((t) => {
      if (!t) return t;
      const next = { ...t, ...patch };
      saveRunningTest(next);
      return next;
    });
  }, []);

  const finish = useCallback(async () => {
    if (!test || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setConfirmOpen(false);
    const answers = scoreTest(test);
    const durationSec = Math.min(test.timeLimitSec, Math.round((Date.now() - test.startedAt) / 1000));
    const choice = queryToChoice(new URLSearchParams(paramsKey));
    const id = user ? await submitTest(test, answers, durationSec, { ...choice }) : null;
    clearRunningTest();
    setResult({ answers, durationSec, saved: !user ? 'anon' : id ? 'saved' : 'failed', id });
    setSubmitting(false);
    window.scrollTo({ top: 0 });
  }, [test, user, paramsKey]);

  const remaining = test ? test.timeLimitSec - Math.floor((now - test.startedAt) / 1000) : 0;

  // Time's up → submit automatically.
  useEffect(() => {
    if (test && !result && remaining <= 0) void Promise.resolve().then(finish);
  }, [remaining, test, result, finish]);

  if (error) {
    return (
      <Centered>
        <p className="mb-6 font-medium text-text-primary">{error}</p>
        <Link href="/test" className="font-semibold text-accent">Back to Test</Link>
      </Centered>
    );
  }
  if (result && test) {
    return <TestReview questions={test.questions} answers={result.answers} durationSec={result.durationSec} saved={result.saved} resultId={result.id} />;
  }
  if (!test || submitting) {
    return (
      <Centered>
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        <p className="mt-4 text-text-secondary">{submitting ? 'Checking your answers…' : 'Preparing your test…'}</p>
      </Centered>
    );
  }
  if (!test.questions.length) {
    return (
      <Centered>
        <p className="mb-6 font-medium text-text-primary">No questions match those filters.</p>
        <Link href="/test" className="font-semibold text-accent">Choose again</Link>
      </Centered>
    );
  }

  const q = test.questions[test.index];
  const total = test.questions.length;
  const answeredCount = Object.keys(test.answers).length;
  const unanswered = total - answeredCount;
  const isFlagged = test.flagged.includes(q.id);
  const isLast = test.index === total - 1;
  const lowTime = remaining <= 60;

  const go = (i: number) => {
    update({ index: Math.max(0, Math.min(total - 1, i)) });
    setGridOpen(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pt-4 pb-32 sm:px-6 md:pb-12">
      {/* Header: timer, progress, grid, exit */}
      <div className="mb-5 flex items-center justify-between gap-2">
        <span
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-sm font-medium tabular-nums ${
            lowTime ? 'border-error text-error' : 'border-border text-text-primary'
          }`}
          aria-live={lowTime ? 'polite' : 'off'}
        >
          <Clock className="h-4 w-4" /> {formatClock(remaining)}
        </span>
        <span className="label-mono tabular">
          {String(test.index + 1).padStart(2, '0')}/{String(total).padStart(2, '0')} · {answeredCount} done
        </span>
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setGridOpen(true)}
            aria-label="All questions"
            className="flex h-10 w-10 items-center justify-center rounded-full text-text-secondary hover:bg-bg-surface-hover"
          >
            <LayoutGrid className="h-5 w-5" />
          </button>
          <Link
            href="/test"
            onClick={clearRunningTest}
            aria-label="Quit test"
            className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-text-secondary hover:bg-bg-surface-hover"
          >
            <X className="h-5 w-5" />
          </Link>
        </div>
      </div>

      <QuestionStem question={q} />
      <OptionList
        question={q}
        selected={test.answers[q.id]}
        reveal={false}
        onSelect={(key) => update({ answers: { ...test.answers, [q.id]: key } })}
      />

      <button
        type="button"
        onClick={() =>
          update({ flagged: isFlagged ? test.flagged.filter((id) => id !== q.id) : [...test.flagged, q.id] })
        }
        className={`mt-4 inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium ${
          isFlagged ? 'border-warning bg-warning/15 text-warning' : 'border-border text-text-secondary'
        }`}
      >
        <Flag className="h-4 w-4" /> {isFlagged ? 'Flagged for review' : 'Flag for review'}
      </button>

      <BottomBar>
        <SecondaryButton onClick={() => go(test.index - 1)} disabled={test.index === 0} className="flex-none px-4">
          <ChevronLeft className="h-5 w-5" />
          <span className="sr-only">Previous</span>
        </SecondaryButton>
        {isLast ? (
          <PrimaryButton onClick={() => (unanswered > 0 ? setConfirmOpen(true) : void finish())}>Submit test</PrimaryButton>
        ) : (
          <PrimaryButton onClick={() => go(test.index + 1)}>
            Next <ChevronRight className="h-5 w-5" />
          </PrimaryButton>
        )}
      </BottomBar>

      {/* Question grid */}
      {gridOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 md:items-center md:justify-center" onClick={() => setGridOpen(false)}>
          <div
            role="dialog"
            aria-label="All questions"
            className="w-full rounded-t-2xl bg-bg-primary p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] md:max-w-md md:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <p className="font-semibold text-text-primary">Questions</p>
              <p className="text-xs text-text-secondary">{answeredCount}/{total} answered</p>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {test.questions.map((qq, i) => {
                const answered = !!test.answers[qq.id];
                const flagged = test.flagged.includes(qq.id);
                const current = i === test.index;
                return (
                  <button
                    key={qq.id}
                    type="button"
                    onClick={() => go(i)}
                    className={`relative h-11 rounded-lg border font-mono text-sm font-medium tabular-nums ${
                      current ? 'ring-2 ring-text-primary ring-offset-2 ring-offset-bg-primary' : ''
                    } ${answered ? 'btn-solid border-transparent' : 'border-border text-text-secondary'}`}
                  >
                    {i + 1}
                    {flagged && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-warning" />}
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex gap-3">
              <SecondaryButton onClick={() => setGridOpen(false)}>Close</SecondaryButton>
              <PrimaryButton onClick={() => (unanswered > 0 ? (setGridOpen(false), setConfirmOpen(true)) : void finish())}>
                Submit
              </PrimaryButton>
            </div>
          </div>
        </div>
      )}

      {/* Submit with unanswered questions */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 md:items-center md:justify-center" onClick={() => setConfirmOpen(false)}>
          <div
            role="alertdialog"
            aria-label="Submit test"
            className="w-full rounded-t-2xl bg-bg-primary p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] md:max-w-sm md:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-lg font-semibold text-text-primary">Submit now?</p>
            <p className="mt-1 text-sm text-text-secondary">
              {unanswered} question{unanswered > 1 ? 's are' : ' is'} unanswered and will count as wrong.
            </p>
            <div className="mt-5 flex gap-3">
              <SecondaryButton onClick={() => setConfirmOpen(false)}>Keep going</SecondaryButton>
              <PrimaryButton onClick={() => void finish()}>Finish test</PrimaryButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TestSessionPage() {
  return (
    <Suspense fallback={<Centered><p className="text-text-secondary">Preparing your test…</p></Centered>}>
      <TestRunner />
    </Suspense>
  );
}
