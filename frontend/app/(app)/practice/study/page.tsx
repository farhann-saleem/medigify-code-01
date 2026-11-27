'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Check, Eye, RotateCcw } from 'lucide-react';
import { queryToChoice } from '@/components/quiz/SessionSetup';
import {
  BottomBar,
  Explanation,
  PrimaryButton,
  QuestionStem,
  SecondaryButton,
  SessionHeader,
} from '@/components/quiz/QuizParts';
import { pickPracticeQuestions } from '@/lib/questions';
import { addToCards } from '@/lib/cards';
import { useUser } from '@/hooks/useUser';
import type { MCQ } from '@/lib/types';

function Loading({ text }: { text: string }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      <p className="mt-4 text-text-secondary">{text}</p>
    </div>
  );
}

function StudyDeck() {
  const sp = useSearchParams();
  const { user } = useUser();
  const [cards, setCards] = useState<MCQ[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<string[]>([]);
  const [again, setAgain] = useState<MCQ[]>([]);

  useEffect(() => {
    let alive = true;
    const c = queryToChoice(new URLSearchParams(sp.toString()));
    pickPracticeQuestions(c)
      .then((qs) => alive && setCards(qs))
      .catch(() => alive && setError('Could not load cards. Check your connection.'));
    return () => {
      alive = false;
    };
  }, [sp]);

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="mb-6 font-medium text-text-primary">{error}</p>
        <Link href="/practice" className="font-semibold text-accent">Back to Practice</Link>
      </div>
    );
  }
  if (!cards) return <Loading text="Preparing your cards…" />;
  if (!cards.length) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="mb-6 font-medium text-text-primary">No cards match those filters.</p>
        <Link href="/practice" className="font-semibold text-accent">Choose again</Link>
      </div>
    );
  }

  const done = index >= cards.length;

  if (done) {
    return (
      <div className="mx-auto max-w-2xl px-4 pt-10 pb-32 text-center md:pb-12">
        <p className="text-sm font-semibold uppercase tracking-wider text-text-secondary">Deck complete</p>
        <h1 className="mt-2 font-heading text-3xl font-bold text-text-primary">
          {known.length} / {cards.length} known
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-sm text-text-secondary">
          {again.length
            ? user
              ? `${again.length} card${again.length > 1 ? 's' : ''} added to your Cards deck to review later.`
              : 'Log in to keep the cards you want to review.'
            : 'You knew every card. Try a quiz or a test next.'}
        </p>
        <BottomBar>
          <SecondaryButton onClick={() => { setIndex(0); setFlipped(false); setKnown([]); setAgain([]); }}>
            <RotateCcw className="h-4 w-4" /> Again
          </SecondaryButton>
          <Link href={again.length && user ? '/flashcards' : '/practice'} className="flex flex-1">
            <PrimaryButton>{again.length && user ? 'Open Cards' : 'New deck'}</PrimaryButton>
          </Link>
        </BottomBar>
      </div>
    );
  }

  const card = cards[index];
  const next = (knewIt: boolean) => {
    if (knewIt) setKnown((k) => [...k, card.id]);
    else {
      setAgain((a) => [...a, card]);
      if (user) void addToCards([card], 'wrong');
    }
    setFlipped(false);
    setIndex((i) => i + 1);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pt-4 pb-32 sm:px-6 md:pb-12">
      <SessionHeader index={index} total={cards.length} exitHref="/practice" />

      <div className="rounded-2xl border border-border bg-bg-surface p-5">
        <QuestionStem question={card} />
        {!flipped ? (
          <ul className="space-y-1.5 text-[15px] text-text-secondary">
            {(Object.keys(card.options) as (keyof MCQ['options'])[])
              .filter((k) => card.options[k])
              .map((k) => (
                <li key={k}>
                  <span className="font-semibold text-text-primary">{k.toUpperCase()}.</span> {card.options[k]}
                </li>
              ))}
          </ul>
        ) : (
          <div className="mt-1 rounded-xl bg-success/10 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-success">Answer</p>
            <p className="mt-1 text-lg font-semibold text-text-primary">
              {card.correct_option.toUpperCase()}. {card.options[card.correct_option]}
            </p>
          </div>
        )}
      </div>

      {flipped && (
        <div className="mt-4">
          <Explanation question={card} />
        </div>
      )}

      <BottomBar>
        {!flipped ? (
          <PrimaryButton onClick={() => setFlipped(true)}>
            <Eye className="h-5 w-5" /> Show answer
          </PrimaryButton>
        ) : (
          <>
            <SecondaryButton onClick={() => next(false)}>
              <RotateCcw className="h-4 w-4" /> Review again
            </SecondaryButton>
            <PrimaryButton onClick={() => next(true)}>
              <Check className="h-5 w-5" /> Got it
            </PrimaryButton>
          </>
        )}
      </BottomBar>
    </div>
  );
}

export default function StudyPage() {
  return (
    <Suspense fallback={<Loading text="Preparing your cards…" />}>
      <StudyDeck />
    </Suspense>
  );
}
