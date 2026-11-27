import { ArrowUpRight, Check } from 'lucide-react';
import type { MCQ } from '@/lib/types';
import { getDifficultyLabel } from '@/lib/utils';

/*
 * Flashcard faces in the reference "orbit card" style:
 * light card · inset art panel (initials, pill, round arrow) · small caps label ·
 * big title · short text · hairline · footer tag.
 */

const ABBR: Record<string, string> = {
  Anatomy: 'An',
  Biochemistry: 'Bc',
  'Community medicine': 'Cm',
  Embryology: 'Em',
  Histology: 'Hi',
  Pathology: 'Pa',
  Pharmacology: 'Ph',
  Physiology: 'Py',
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col rounded-[30px] border border-card-line bg-card-bg p-2.5 text-card-fg shadow-[0_24px_50px_-28px_rgba(0,0,0,0.55)]">
      {children}
    </div>
  );
}

function Panel({ big, pill, icon }: { big: React.ReactNode; pill: string; icon: React.ReactNode }) {
  return (
    <div className="relative flex h-[132px] shrink-0 items-center justify-center overflow-hidden rounded-[22px] bg-card-panel">
      <span className="font-display text-[76px] font-bold leading-none tracking-[-0.05em] text-card-fg">{big}</span>
      <span className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-card-fg text-card-bg">
        {icon}
      </span>
      <span className="absolute bottom-3 right-3 rounded-full bg-card-fg px-2.5 py-1 text-[10px] font-bold tracking-[0.12em] text-card-bg">
        {pill}
      </span>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-card-muted">{children}</p>;
}

function Footer({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-auto border-t border-card-line pt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-card-muted">
      {children}
    </p>
  );
}

export function CardFront({ q, position }: { q: MCQ; position: number; total?: number }) {
  return (
    <Shell>
      <Panel big={ABBR[q.subject] ?? q.subject.slice(0, 2)} pill={`Q ${String(position).padStart(2, '0')}`} icon={<ArrowUpRight className="h-4 w-4" />} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 pt-4 pb-2">
        <Label>{q.subject}</Label>
        <p
          className={`mt-2 font-display font-semibold leading-[1.15] tracking-[-0.02em] ${
            q.statement.length > 150 ? 'text-[17px]' : q.statement.length > 95 ? 'text-[19px]' : 'text-[23px]'
          }`}
        >
          {q.statement}
        </p>
        {q.topic && <p className="mt-2 line-clamp-1 text-sm text-card-muted">{q.topic}</p>}
        <Footer>Tap to flip</Footer>
      </div>
    </Shell>
  );
}

export function CardBack({ q }: { q: MCQ }) {
  const why = q.explanation?.[q.correct_option];
  return (
    <Shell>
      <Panel big={q.correct_option.toUpperCase()} pill="ANSWER" icon={<Check className="h-4 w-4" />} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 pt-4 pb-2">
        <Label>Answer · {q.difficulty ? getDifficultyLabel(q.difficulty) : q.subject}</Label>
        <p className="mt-2 font-display text-[22px] font-bold leading-[1.12] tracking-[-0.025em]">
          {q.options[q.correct_option]}
        </p>
        {why && <p className="mt-2.5 text-[14px] leading-relaxed text-card-muted">{why}</p>}
        <Footer>← Again · Got it →</Footer>
      </div>
    </Shell>
  );
}
