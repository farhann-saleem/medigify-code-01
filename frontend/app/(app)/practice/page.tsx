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
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  active ? 'border-accent bg-accent/10' : 'border-border bg-bg-surface hover:border-accent/40'
                }`}
              >
                <Icon className={`mb-2 h-5 w-5 ${active ? 'text-accent' : 'text-text-secondary'}`} />
                <p className="text-sm font-semibold text-text-primary">{label}</p>
                <p className="mt-0.5 text-xs leading-snug text-text-secondary">{desc}</p>
              </button>
            );
          })}
        </div>
      }
    />
  );
}
