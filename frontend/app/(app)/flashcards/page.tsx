'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Eye, Layers, RotateCcw, Trash2, XCircle, Bookmark } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useUser } from '@/hooks/useUser';
import { fetchFlashcardQuestions } from '@/lib/questions';
import { isDue, removeCard, reviewCard, type CardRow } from '@/lib/cards';
import type { MCQ } from '@/lib/types';
import {
  BottomBar,
  Explanation,
  PrimaryButton,
  QuestionStem,
  SecondaryButton,
  SessionHeader,
} from '@/components/quiz/QuizParts';

type Filter = 'all' | 'wrong' | 'saved';

/* ── Review mode: flip through due cards ─────────────────────────────────── */
function Review({
  deck,
  questions,
  onDone,
  onReviewed,
}: {
  deck: CardRow[];
  questions: Map<string, MCQ>;
  onDone: () => void;
  onReviewed: (id: string, patch: Partial<CardRow>) => void;
}) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownCount, setKnownCount] = useState(0);
  const playable = deck.filter((c) => questions.has(c.question_id));

  if (index >= playable.length) {
    return (
      <div className="mx-auto max-w-2xl px-4 pt-10 pb-32 text-center md:pb-12">
        <p className="text-sm font-semibold uppercase tracking-wider text-text-secondary">Review done</p>
        <h1 className="mt-2 font-heading text-3xl font-bold text-text-primary">
          {knownCount} / {playable.length} known
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm text-text-secondary">
          Cards you knew come back in a few days. The rest come back tomorrow.
        </p>
        <BottomBar>
          <PrimaryButton onClick={onDone}>Back to Cards</PrimaryButton>
        </BottomBar>
      </div>
    );
  }

  const card = playable[index];
  const q = questions.get(card.question_id)!;

  const answer = async (knewIt: boolean) => {
    if (knewIt) setKnownCount((k) => k + 1);
    const { update } = await reviewCard(card, knewIt);
    onReviewed(card.id, update);
    setFlipped(false);
    setIndex((i) => i + 1);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pt-4 pb-32 sm:px-6 md:pb-12">
      <SessionHeader index={index} total={playable.length} exitHref="/flashcards" onExit={onDone} />
      <div className="rounded-2xl border border-border bg-bg-surface p-5">
        <QuestionStem question={q} />
        {!flipped ? (
          <ul className="space-y-1.5 text-[15px] text-text-secondary">
            {(Object.keys(q.options) as (keyof MCQ['options'])[])
              .filter((k) => q.options[k])
              .map((k) => (
                <li key={k}>
                  <span className="font-semibold text-text-primary">{k.toUpperCase()}.</span> {q.options[k]}
                </li>
              ))}
          </ul>
        ) : (
          <div className="mt-1 rounded-xl bg-success/10 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-success">Answer</p>
            <p className="mt-1 text-lg font-semibold text-text-primary">
              {q.correct_option.toUpperCase()}. {q.options[q.correct_option]}
            </p>
          </div>
        )}
      </div>
      {flipped && (
        <div className="mt-4">
          <Explanation question={q} />
        </div>
      )}
      <BottomBar>
        {!flipped ? (
          <PrimaryButton onClick={() => setFlipped(true)}>
            <Eye className="h-5 w-5" /> Show answer
          </PrimaryButton>
        ) : (
          <>
            <SecondaryButton onClick={() => void answer(false)}>
              <RotateCcw className="h-4 w-4" /> Review again
            </SecondaryButton>
            <PrimaryButton onClick={() => void answer(true)}>
              <Check className="h-5 w-5" /> Got it
            </PrimaryButton>
          </>
        )}
      </BottomBar>
    </div>
  );
}

/* ── Deck overview ───────────────────────────────────────────────────────── */
export default function CardsPage() {
  const { user, isLoading: userLoading } = useUser();
  const [cards, setCards] = useState<CardRow[] | null>(null);
  const [questions, setQuestions] = useState<Map<string, MCQ>>(() => new Map());
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [reviewDeck, setReviewDeck] = useState<CardRow[] | null>(null);

  const load = useCallback(async () => {
    try {
      const [res, qs] = await Promise.all([
        createClient()
          .from('flashcards')
          .select('id, question_id, subject, topic, source, easiness_factor, interval_days, repetitions, next_review_date, created_at')
          .order('next_review_date', { ascending: true })
          .order('created_at', { ascending: false }),
        fetchFlashcardQuestions(),
      ]);
      if (res.error) throw res.error;
      setQuestions(qs);
      setCards((res.data ?? []) as CardRow[]);
    } catch {
      setError('Could not load your cards right now.');
      setCards([]);
    }
  }, []);

  useEffect(() => {
    if (userLoading || !user) return;
    void Promise.resolve().then(load);
  }, [userLoading, user, load]);

  const due = useMemo(() => (cards ?? []).filter(isDue), [cards]);
  const wrongCount = (cards ?? []).filter((c) => c.source === 'wrong').length;
  const savedCount = (cards ?? []).filter((c) => c.source !== 'wrong').length;
  const shown = (cards ?? []).filter((c) => filter === 'all' || (filter === 'wrong' ? c.source === 'wrong' : c.source !== 'wrong'));

  if (reviewDeck) {
    return (
      <Review
        deck={reviewDeck}
        questions={questions}
        onDone={() => setReviewDeck(null)}
        onReviewed={(id, patch) => setCards((cs) => cs?.map((c) => (c.id === id ? { ...c, ...patch } : c)) ?? cs)}
      />
    );
  }

  if (cards === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-32 sm:px-6 md:pb-12">
      <h1 className="font-heading text-2xl font-bold text-text-primary md:text-3xl">Cards</h1>
      <p className="mt-1 mb-5 text-sm text-text-secondary">
        Questions you got wrong land here automatically. Add any question yourself with “Add to Cards”.
      </p>

      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">{error}</p>
      )}

      <div className="mb-5 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-border bg-bg-surface p-3">
          <p className="text-2xl font-bold tabular-nums text-accent">{due.length}</p>
          <p className="text-xs text-text-secondary">Due today</p>
        </div>
        <div className="rounded-xl border border-border bg-bg-surface p-3">
          <p className="text-2xl font-bold tabular-nums text-text-primary">{wrongCount}</p>
          <p className="text-xs text-text-secondary">From mistakes</p>
        </div>
        <div className="rounded-xl border border-border bg-bg-surface p-3">
          <p className="text-2xl font-bold tabular-nums text-text-primary">{savedCount}</p>
          <p className="text-xs text-text-secondary">Saved by you</p>
        </div>
      </div>

      {cards.length === 0 ? (
        <div className="rounded-2xl border border-border bg-bg-surface p-8 text-center">
          <Layers className="mx-auto mb-3 h-8 w-8 text-text-secondary" />
          <p className="font-semibold text-text-primary">No cards yet</p>
          <p className="mx-auto mt-1 max-w-xs text-sm text-text-secondary">
            Take a quiz or a test. Every question you miss shows up here for review.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/practice" className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-primary">Practice</Link>
            <Link href="/test" className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white">Take a test</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-3 flex gap-2" role="tablist">
            {([
              ['all', 'All', cards.length],
              ['wrong', 'Mistakes', wrongCount],
              ['saved', 'Saved', savedCount],
            ] as [Filter, string, number][]).map(([id, label, n]) => (
              <button
                key={id}
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${
                  filter === id ? 'border-accent bg-accent text-white' : 'border-border bg-bg-surface text-text-primary'
                }`}
              >
                {label} <span className="opacity-70">{n}</span>
              </button>
            ))}
          </div>

          <ul className="space-y-2">
            {shown.map((c) => {
              const q = questions.get(c.question_id);
              return (
                <li key={c.id} className="flex items-start gap-3 rounded-xl border border-border bg-bg-surface p-4">
                  {c.source === 'wrong' ? (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-label="From a mistake" />
                  ) : (
                    <Bookmark className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-label="Saved by you" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] text-text-primary">{q?.statement ?? 'Question unavailable'}</p>
                    <p className="mt-1 text-xs text-text-secondary">
                      {c.subject}
                      {isDue(c) ? ' · due now' : c.next_review_date ? ` · next ${c.next_review_date}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Remove card"
                    onClick={async () => {
                      if (await removeCard(c.id)) setCards((cs) => cs?.filter((x) => x.id !== c.id) ?? cs);
                    }}
                    className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-bg-surface-hover hover:text-error"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>

          <BottomBar>
            {due.length > 0 ? (
              <PrimaryButton onClick={() => setReviewDeck(due)}>Review {due.length} due</PrimaryButton>
            ) : (
              <PrimaryButton onClick={() => setReviewDeck(shown)}>Review all {shown.length}</PrimaryButton>
            )}
          </BottomBar>
        </>
      )}
    </div>
  );
}
