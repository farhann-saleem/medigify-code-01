'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Layers } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useUser } from '@/hooks/useUser';
import { fetchFlashcardQuestions, flashcardQuestionsOffline } from '@/lib/questions';
import { isOfflineError } from '@/lib/offlineBank';

const CARDS_CACHE = 'medigify-cards-v1';
import { removeCard, type CardRow } from '@/lib/cards';
import type { MCQ } from '@/lib/types';
import OrbitDeck from '@/components/quiz/OrbitDeck';
import { CardBack, CardFront } from '@/components/quiz/FlashFaces';

type Filter = 'all' | 'wrong' | 'saved';

/**
 * Cards = every question the user missed or saved. They stay until the user
 * deletes them. Tap a card to flip, swipe to browse.
 */
export default function CardsPage() {
  const { user, isLoading: userLoading } = useUser();
  const [cards, setCards] = useState<CardRow[] | null>(null);
  const [questions, setQuestions] = useState<Map<string, MCQ>>(() => new Map());
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const load = useCallback(async () => {
    try {
      const [res, qs] = await Promise.all([
        createClient()
          .from('flashcards')
          .select('id, question_id, subject, topic, source, easiness_factor, interval_days, repetitions, next_review_date, created_at')
          .order('created_at', { ascending: false }),
        fetchFlashcardQuestions(),
      ]);
      if (res.error) throw res.error;
      setQuestions(qs);
      setCards((res.data ?? []) as CardRow[]);
      try {
        localStorage.setItem(CARDS_CACHE, JSON.stringify(res.data ?? []));
      } catch {
        /* ignore */
      }
    } catch (e) {
      // No connection: the last list of cards + the questions saved on this phone.
      if (isOfflineError(e)) {
        try {
          const cached = JSON.parse(localStorage.getItem(CARDS_CACHE) || '[]') as CardRow[];
          setQuestions(await flashcardQuestionsOffline(cached.map((c) => c.question_id)));
          setCards(cached);
          return;
        } catch {
          /* fall through */
        }
      }
      setError('Could not load your cards right now.');
      setCards([]);
    }
  }, []);

  useEffect(() => {
    if (userLoading || !user) return;
    void Promise.resolve().then(load);
  }, [userLoading, user, load]);

  const wrongCount = (cards ?? []).filter((c) => c.source === 'wrong').length;
  const savedCount = (cards ?? []).filter((c) => c.source !== 'wrong').length;

  // Deck and list show the same cards (current filter), newest first.
  const shown = useMemo(
    () =>
      (cards ?? []).filter(
        (c) => questions.has(c.question_id) && (filter === 'all' || (filter === 'wrong' ? c.source === 'wrong' : c.source !== 'wrong')),
      ),
    [cards, questions, filter],
  );
  const safeIndex = Math.min(index, Math.max(0, shown.length - 1));

  const pickFilter = (f: Filter) => {
    setFilter(f);
    setIndex(0);
    setFlipped(false);
  };

  const deleteCard = async (card: CardRow) => {
    setFlipped(false);
    // Optimistic: the next card slides into place straight away.
    setCards((cs) => cs?.filter((x) => x.id !== card.id) ?? cs);
    if (!(await removeCard(card.id))) {
      setError('Could not delete that card. Please try again.');
      void load();
    }
  };

  if (cards === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }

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
            Every question you miss in a quiz or test lands here and stays until you delete it. You can also save any
            card with the bookmark while studying.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/practice" className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold text-text-primary">Practice</Link>
            <Link href="/test" className="btn-solid rounded-xl px-4 py-2.5 text-sm font-semibold">Take a test</Link>
          </div>
        </div>
      ) : (
        <>
          {/* Filter (drives deck + list) */}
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
                onClick={() => pickFilter(id)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${
                  filter === id ? 'btn-solid border-transparent' : 'border-border text-text-primary'
                }`}
              >
                {label} <span className="opacity-70">{n}</span>
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <p className="rounded-[28px] border border-border p-8 text-center text-sm text-text-secondary">No cards here yet.</p>
          ) : (
            <>
              <OrbitDeck
                items={shown}
                index={safeIndex}
                onIndexChange={setIndex}
                flipped={flipped}
                onFlippedChange={setFlipped}
                getKey={(c) => c.id}
                renderFront={(c, i) => (
                  <CardFront
                    q={questions.get(c.question_id)!}
                    position={i + 1}
                    onDelete={i === safeIndex ? () => void deleteCard(c) : undefined}
                  />
                )}
                renderBack={(c) => <CardBack q={questions.get(c.question_id)!} onDelete={() => void deleteCard(c)} />}
              />
              <p className="label-mono -mt-2 text-center tabular">
                {safeIndex + 1} / {shown.length} · tap to flip · swipe for more
              </p>
              <p className="mt-1 text-center text-xs text-text-secondary">
                {shown[safeIndex]?.source === 'wrong' ? 'You missed this one' : 'Saved by you'} ·{' '}
                {shown[safeIndex] && new Date(shown[safeIndex].created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
              </p>
            </>
          )}

        </>
      )}
    </div>
  );
}
