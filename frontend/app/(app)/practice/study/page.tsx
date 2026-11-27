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
  SecondaryButton,
  SessionHeader,
} from '@/components/quiz/QuizParts';
import { pickPracticeQuestions } from '@/lib/questions';
import OrbitDeck from '@/components/quiz/OrbitDeck';
import { CardBack, CardFront, CardPeek } from '@/components/quiz/FlashFaces';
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
    <div className="mx-auto max-w-xl px-4 pt-4 pb-32 sm:px-6 md:pb-12">
      <SessionHeader index={index} total={cards.length} exitHref="/practice" />

      <div className="pt-8">
        <OrbitDeck
          items={cards}
          index={index}
          flipped={flipped}
          onFlip={() => setFlipped(true)}
          onSwipe={(dir) => next(dir === 'right')}
          renderFront={(c) => <CardFront q={c} position={index + 1} total={cards.length} />}
          renderBack={(c) => <CardBack q={c} />}
          renderPeek={(c) => <CardPeek q={c} />}
        />
      </div>

      {flipped && (
        <details className="mt-5 rounded-2xl border border-border p-4">
          <summary className="label-mono cursor-pointer">Why the other options are wrong</summary>
          <div className="mt-3">
            <Explanation question={card} />
          </div>
        </details>
      )}

      <BottomBar>
        {!flipped ? (
          <PrimaryButton onClick={() => setFlipped(true)}>
            <Eye className="h-5 w-5" /> Show answer
          </PrimaryButton>
        ) : (
          <>
            <SecondaryButton onClick={() => next(false)}>
              <RotateCcw className="h-4 w-4" /> Again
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
