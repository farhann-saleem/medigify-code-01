import type { MCQ } from '@/lib/types';
import { getDifficultyLabel } from '@/lib/utils';

function keys(q: MCQ) {
  return (Object.keys(q.options) as (keyof MCQ['options'])[]).filter((k) => q.options[k]);
}

export function CardFront({ q, position, total }: { q: MCQ; position: number; total: number }) {
  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="label-mono truncate">{q.subject}</span>
        <span className="label-mono tabular">{String(position).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
      </div>
      <p className="text-[19px] font-medium leading-snug text-text-primary">{q.statement}</p>
      <ul className="mt-5 space-y-2.5 border-t border-border pt-4">
        {keys(q).map((k) => (
          <li key={k} className="flex gap-3 text-[15px] leading-snug text-text-secondary">
            <span className="font-mono text-xs font-medium uppercase text-text-primary">{k}</span>
            <span>{q.options[k]}</span>
          </li>
        ))}
      </ul>
      <p className="label-mono mt-auto pt-5 text-center">Tap to reveal</p>
    </div>
  );
}

export function CardBack({ q }: { q: MCQ }) {
  const why = q.explanation?.[q.correct_option];
  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="label-mono !text-success">Answer</span>
        {q.difficulty && <span className="label-mono">{getDifficultyLabel(q.difficulty)}</span>}
      </div>
      <p className="display text-[34px] leading-[0.95] text-text-primary">
        <span className="mr-2 font-mono text-base align-top text-text-secondary">{q.correct_option.toUpperCase()}</span>
        {q.options[q.correct_option]}
      </p>
      {why && <p className="mt-5 border-t border-border pt-4 text-[15px] leading-relaxed text-text-secondary">{why}</p>}
      <p className="label-mono mt-auto pt-5 text-center">← Again · Got it →</p>
    </div>
  );
}

/** What peeks out behind the active card. */
export function CardPeek({ q }: { q: MCQ }) {
  return (
    <div className="flex h-full items-start justify-between p-5 opacity-60">
      <span className="label-mono truncate">{q.subject}</span>
    </div>
  );
}
