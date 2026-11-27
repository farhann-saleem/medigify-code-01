'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Layers, ListChecks } from 'lucide-react';
import SessionSetup, { choiceToQuery } from '@/components/quiz/SessionSetup';
import { clearPracticeSession } from '@/lib/practiceStorage';

type Mode = 'study' | 'quiz';

const MODES: { id: Mode; label: string; desc: string; icon: typeof Layers }[] = [
  { id: 'study', label: 'Flashcards', desc: 'Flip cards to learn a topic', icon: Layers },
  { id: 'quiz', label: 'Quiz', desc: 'Answer and see why, one by one', icon: ListChecks },
];

export default function PracticePage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('study');

  return (
    <SessionSetup
      title="Practice"
      subtitle="Pick what you want to focus on."
      sizes={[5, 10, 20, 30]}
      startLabel={(n) => (mode === 'study' ? `Study ${n} cards` : `Start quiz · ${n} questions`)}
      onStart={(choice) => {
        const q = choiceToQuery(choice);
        if (mode === 'study') {
          router.push(`/practice/study?${q}`);
        } else {
          clearPracticeSession();
          router.push(`/practice/session?${q}`);
        }
      }}
      extra={
        <div role="radiogroup" aria-label="Practice mode" className="mb-6 grid grid-cols-2 gap-2">
          {MODES.map(({ id, label, desc, icon: Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setMode(id)}
                className={`rounded-2xl border p-4 text-left transition-colors ${
                  active ? 'btn-solid border-transparent' : 'border-border hover:border-text-secondary'
                }`}
              >
                <Icon className="mb-6 h-5 w-5 opacity-80" />
                <p className="display text-2xl">{label}</p>
                <p className={`mt-1 text-xs leading-snug ${active ? 'opacity-70' : 'text-text-secondary'}`}>{desc}</p>
              </button>
            );
          })}
        </div>
      }
    />
  );
}
