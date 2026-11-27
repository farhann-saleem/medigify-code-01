'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { X } from 'lucide-react';
import { queryToChoice } from '@/components/quiz/SessionSetup';
import OrbitDeck from '@/components/quiz/OrbitDeck';
import { CardBack, CardFront } from '@/components/quiz/FlashFaces';
import { pickPracticeQuestions } from '@/lib/questions';
import { addToCards, removeCardByQuestion, savedQuestionIds } from '@/lib/cards';
import { useUser } from '@/hooks/useUser';
import type { MCQ } from '@/lib/types';

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-2xl px-4 py-16 text-center">{children}</div>;
}

function StudyDeck() {
  const sp = useSearchParams();
  const { user } = useUser();
  const [cards, setCards] = useState<MCQ[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [saved, setSaved] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    let alive = true;
    pickPracticeQuestions(queryToChoice(new URLSearchParams(sp.toString())))
      .then(async (qs) => {
        if (!alive) return;
        setCards(qs);
        setSaved(await savedQuestionIds(qs.map((q) => q.id)));
      })
      .catch(() => alive && setError('Could not load cards. Check your connection.'));
    return () => {
      alive = false;
    };
  }, [sp]);

  const toggleSave = async (q: MCQ) => {
    if (!user) return;
    const isSaved = saved.has(q.id);
    setSaved((s) => {
      const n = new Set(s);
      if (isSaved) n.delete(q.id);
      else n.add(q.id);
      return n;
    });
    const ok = isSaved ? await removeCardByQuestion(q.id) : await addToCards([q], 'saved');
    if (!ok) {
      // undo optimistic change
      setSaved((s) => {
        const n = new Set(s);
        if (isSaved) n.add(q.id);
        else n.delete(q.id);
        return n;
      });
    }
  };

  if (error) {
    return (
      <Centered>
        <p className="mb-6 font-medium text-text-primary">{error}</p>
        <Link href="/practice" className="font-semibold text-text-primary underline underline-offset-4">Back to Practice</Link>
      </Centered>
    );
  }
  if (!cards) {
    return (
      <Centered>
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        <p className="mt-4 text-text-secondary">Preparing your cards…</p>
      </Centered>
    );
  }
  if (!cards.length) {
    return (
      <Centered>
        <p className="mb-6 font-medium text-text-primary">No cards match those filters.</p>
        <Link href="/practice" className="font-semibold text-text-primary underline underline-offset-4">Choose again</Link>
      </Centered>
    );
  }

  const saveFor = (q: MCQ) => (user ? { saved: saved.has(q.id), onToggle: () => void toggleSave(q) } : undefined);

  return (
    <div className="mx-auto max-w-xl overflow-x-clip px-4 pt-4 pb-10 sm:px-6">
      <div className="mb-3 flex items-center justify-between">
        <span className="label-mono tabular">
          {String(index + 1).padStart(2, '0')} / {String(cards.length).padStart(2, '0')}
        </span>
        <Link
          href="/practice"
          aria-label="Close deck"
          className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-text-secondary hover:bg-bg-surface-hover hover:text-text-primary"
        >
          <X className="h-5 w-5" />
        </Link>
      </div>
      <div className="mb-2 h-[3px] w-full bg-border">
        <div className="h-[3px] bg-text-primary transition-all duration-300" style={{ width: `${((index + 1) / cards.length) * 100}%` }} />
      </div>

      <OrbitDeck
        items={cards}
        index={index}
        onIndexChange={setIndex}
        flipped={flipped}
        onFlippedChange={setFlipped}
        getKey={(c) => c.id}
        renderFront={(c, i) => <CardFront q={c} position={i + 1} save={saveFor(c)} />}
        renderBack={(c) => <CardBack q={c} save={saveFor(c)} />}
      />

      <p className="label-mono -mt-2 text-center">Tap to flip · swipe for more{user ? ' · bookmark to keep' : ''}</p>

      {index === cards.length - 1 && (
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/flashcards" className="rounded-full border border-border px-4 py-2 text-sm font-semibold text-text-primary">
            Open Cards
          </Link>
          <Link href="/practice" className="btn-solid rounded-full px-4 py-2 text-sm font-semibold">
            New deck
          </Link>
        </div>
      )}
    </div>
  );
}

export default function StudyPage() {
  return (
    <Suspense fallback={<Centered><p className="text-text-secondary">Preparing your cards…</p></Centered>}>
      <StudyDeck />
    </Suspense>
  );
}
