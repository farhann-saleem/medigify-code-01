'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bookmark, Check, Eye, Layers, RotateCcw, Trash2, XCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useUser } from '@/hooks/useUser';
import { fetchFlashcardQuestions } from '@/lib/questions';
import { isDue, removeCard, reviewCard, type CardRow } from '@/lib/cards';
import type { MCQ } from '@/lib/types';
import OrbitDeck from '@/components/quiz/OrbitDeck';
import { CardBack, CardFront } from '@/components/quiz/FlashFaces';
import { Explanation, PrimaryButton, SecondaryButton } from '@/components/quiz/QuizParts';

type Filter = 'all' | 'wrong' | 'saved';

export default function CardsPage() {
  const { user, isLoading: userLoading } = useUser();
  const [cards, setCards] = useState<CardRow[] | null>(null);
  const [questions, setQuestions] = useState<Map<string, MCQ>>(() => new Map());
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');

  // Deck = snapshot taken when the page loads (due cards, or everything if none due)
  const [deck, setDeck] = useState<CardRow[]>([]);
  const [deckIsDue, setDeckIsDue] = useState(true);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState(0);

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
      const rows = (res.data ?? []) as CardRow[];
      const playable = rows.filter((c) => qs.has(c.question_id));
      const due = playable.filter(isDue);
      setQuestions(qs);
      setCards(rows);
      setDeck(due.length ? due : playable);
      setDeckIsDue(due.length > 0);
      setIndex(0);
      setKnown(0);
      setFlipped(false);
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

  const answer = async (knewIt: boolean) => {
    const card = deck[index];
    if (!card) return;
    if (knewIt) setKnown((k) => k + 1);
    setFlipped(false);
    setIndex((i) => i + 1);
    const { update } = await reviewCard(card, knewIt);
    setCards((cs) => cs?.map((c) => (c.id === card.id ? { ...c, ...update } : c)) ?? cs);
  };

  if (cards === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }

  const current = deck[index];
  const currentQ = current ? questions.get(current.question_id) : undefined;
  const finished = deck.length > 0 && index >= deck.length;

  return (
    <div className="mx-auto max-w-2xl overflow-x-clip px-4 pt-5 pb-12 sm:px-6">
      <h1 className="sr-only">Cards</h1>

      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">{error}</p>
      )}

      {cards.length === 0 ? (
        <div className="rounded-[28px] border border-border p-8 text-center">
          <Layers className="mx-auto mb-3 h-8 w-8 text-text-secondary" />
          <p className="display text-3xl text-text-primary">No cards yet</p>
          <p className="mx-auto mt-2 max-w-xs text-sm text-text-secondary">
            Every question you miss in a quiz or test lands here. You can also tap “Add to Cards” on any question.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/practice" className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-primary">Practice</Link>
            <Link href="/test" className="btn-solid rounded-xl px-4 py-2.5 text-sm font-semibold">Take a test</Link>
          </div>
        </div>
      ) : (
        <>
          {/* ── Deck ── */}
          <div className="mb-1 flex items-baseline justify-between">
            <p className="label-mono">{deckIsDue ? 'Due today' : 'Nothing due · practise all'}</p>
            <p className="label-mono tabular">
              {finished ? deck.length : Math.min(index + 1, deck.length)} / {deck.length}
            </p>
          </div>

          {finished ? (
            <div className="my-4 rounded-[30px] border border-border p-8 text-center">
              <p className="label-mono">Session done</p>
              <p className="display mt-2 text-5xl text-text-primary">
                {known}/{deck.length}
              </p>
              <p className="mt-2 text-sm text-text-secondary">
                Cards you knew come back in a few days. The rest come back tomorrow.
              </p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-5 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold text-text-primary"
              >
                <RotateCcw className="h-4 w-4" /> Go again
              </button>
            </div>
          ) : (
            <>
              <OrbitDeck
                items={deck}
                index={index}
                flipped={flipped}
                onFlip={() => setFlipped(true)}
                onSwipe={(dir) => void answer(dir === 'right')}
                renderFront={(c, i) => {
                  const q = questions.get(c.question_id);
                  return q ? <CardFront q={q} position={i + 1} /> : null;
                }}
                renderBack={(c) => {
                  const q = questions.get(c.question_id);
                  return q ? <CardBack q={q} /> : null;
                }}
              />
              <div className="mx-auto mt-1 flex max-w-sm gap-3">
                {!flipped ? (
                  <PrimaryButton onClick={() => setFlipped(true)}>
                    <Eye className="h-5 w-5" /> Show answer
                  </PrimaryButton>
                ) : (
                  <>
                    <SecondaryButton onClick={() => void answer(false)}>
                      <RotateCcw className="h-4 w-4" /> Again
                    </SecondaryButton>
                    <PrimaryButton onClick={() => void answer(true)}>
                      <Check className="h-5 w-5" /> Got it
                    </PrimaryButton>
                  </>
                )}
              </div>
              {flipped && currentQ && (
                <details className="mx-auto mt-4 max-w-sm rounded-2xl border border-border p-4">
                  <summary className="label-mono cursor-pointer">Why the other options are wrong</summary>
                  <div className="mt-3">
                    <Explanation question={currentQ} />
                  </div>
                </details>
              )}
            </>
          )}

          {/* ── Your deck: stats + list ── */}
          <section className="mt-10">
            <div className="mb-4 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border">
              {[
                ['Due', due.length],
                ['Mistakes', wrongCount],
                ['Saved', savedCount],
              ].map(([label, n]) => (
                <div key={label as string} className="py-3 text-center">
                  <p className="display tabular text-[34px] text-text-primary">{n}</p>
                  <p className="label-mono">{label}</p>
                </div>
              ))}
            </div>

            <div className="mb-2 flex gap-2" role="tablist">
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
                    filter === id ? 'btn-solid border-transparent' : 'border-border text-text-primary'
                  }`}
                >
                  {label} <span className="opacity-70">{n}</span>
                </button>
              ))}
            </div>

            <ul className="border-t border-border">
              {shown.map((c) => {
                const q = questions.get(c.question_id);
                return (
                  <li key={c.id} className="flex items-start gap-3 border-b border-border py-4">
                    {c.source === 'wrong' ? (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" aria-label="From a mistake" />
                    ) : (
                      <Bookmark className="mt-0.5 h-4 w-4 shrink-0 text-text-primary" aria-label="Saved by you" />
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
                        if (await removeCard(c.id)) {
                          setCards((cs) => cs?.filter((x) => x.id !== c.id) ?? cs);
                          setDeck((d) => d.filter((x) => x.id !== c.id));
                        }
                      }}
                      className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-bg-surface-hover hover:text-error"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
