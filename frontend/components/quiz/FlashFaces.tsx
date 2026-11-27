'use client';

import {
  Baby,
  Bone,
  Bookmark,
  BookmarkCheck,
  FlaskConical,
  Grid3x3,
  HeartPulse,
  Microscope,
  Pill,
  Stethoscope,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { MCQ } from '@/lib/types';
import { getDifficultyLabel } from '@/lib/utils';

/*
 * Flashcard faces in the reference "orbit card" style:
 * light card · inset panel (subject icon, subject name, save button) ·
 * small caps label · big question/answer · footer hint.
 */

export const SUBJECT_ICON: Record<string, LucideIcon> = {
  Anatomy: Bone,
  Physiology: HeartPulse,
  Biochemistry: FlaskConical,
  Pathology: Microscope,
  Pharmacology: Pill,
  Histology: Grid3x3,
  Embryology: Baby,
  'Community medicine': Users,
};

export interface SaveState {
  saved: boolean;
  onToggle: () => void;
}

/** Bin button: first tap arms it ("Delete?"), second tap deletes. Resets after 3s. */
function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(false), 3000);
    return () => window.clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      data-card-action
      onClick={(e) => {
        e.stopPropagation();
        if (armed) onDelete();
        else setArmed(true);
      }}
      aria-label={armed ? 'Tap again to delete this card' : 'Delete card'}
      className={`absolute right-3 top-3 flex h-10 items-center justify-center gap-1.5 rounded-full text-xs font-bold uppercase tracking-[0.08em] transition-all ${
        armed ? 'bg-error px-3.5 text-white' : 'w-10 border border-card-line bg-card-bg text-card-fg'
      }`}
    >
      <Trash2 className="h-4 w-4" />
      {armed && 'Delete?'}
    </button>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col rounded-[30px] border border-card-line bg-card-bg p-2.5 text-card-fg shadow-[0_24px_50px_-28px_rgba(0,0,0,0.55)]">
      {children}
    </div>
  );
}

function Panel({
  q,
  pill,
  center,
  save,
  onDelete,
}: {
  q: MCQ;
  pill: string;
  center?: React.ReactNode;
  save?: SaveState;
  onDelete?: () => void;
}) {
  const Icon = SUBJECT_ICON[q.subject] ?? Stethoscope;
  return (
    <div className="relative flex h-[128px] shrink-0 items-center justify-center overflow-hidden rounded-[22px] bg-card-panel">
      {center ?? <Icon className="h-16 w-16" strokeWidth={1.4} />}
      {onDelete && <DeleteButton onDelete={onDelete} />}
      {save && !onDelete && (
        <button
          type="button"
          data-card-action
          onClick={(e) => {
            e.stopPropagation();
            save.onToggle();
          }}
          aria-pressed={save.saved}
          aria-label={save.saved ? 'Saved to Cards' : 'Save to Cards'}
          className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full ${
            save.saved ? 'bg-card-fg text-card-bg' : 'border border-card-line bg-card-bg text-card-fg'
          }`}
        >
          {save.saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
        </button>
      )}
      <span className="absolute bottom-3 left-3 text-[10px] font-bold uppercase tracking-[0.12em] text-card-muted">{q.subject}</span>
      <span className="absolute bottom-3 right-3 rounded-full bg-card-fg px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-card-bg">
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

function questionSize(text: string) {
  return text.length > 150 ? 'text-[17px]' : text.length > 95 ? 'text-[19px]' : 'text-[23px]';
}

export function CardFront({
  q,
  position,
  save,
  onDelete,
  hint = true,
}: {
  q: MCQ;
  position: number;
  save?: SaveState;
  onDelete?: () => void;
  /** Show the "Tap to see answer" line (off for the landing page's demo deck). */
  hint?: boolean;
}) {
  return (
    <Shell>
      <Panel q={q} pill={`Q ${String(position).padStart(2, '0')}`} save={save} onDelete={onDelete} />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 pt-4 pb-2">
        <Label>{q.topic || q.subject}</Label>
        <p className={`mt-2 font-display font-semibold leading-[1.15] tracking-[-0.02em] ${questionSize(q.statement)}`}>
          {q.statement}
        </p>
        {hint && <Footer>Tap to see answer</Footer>}
      </div>
    </Shell>
  );
}

export function CardBack({ q, save, onDelete }: { q: MCQ; save?: SaveState; onDelete?: () => void }) {
  const why = q.explanation?.[q.correct_option];
  return (
    <Shell>
      <Panel
        q={q}
        pill="Answer"
        save={save}
        onDelete={onDelete}
        center={<span className="font-display text-[76px] font-bold leading-none tracking-[-0.05em]">{q.correct_option.toUpperCase()}</span>}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 pt-4 pb-2">
        <Label>Answer{q.difficulty ? ` · ${getDifficultyLabel(q.difficulty)}` : ''}</Label>
        <p className="mt-2 font-display text-[22px] font-bold leading-[1.12] tracking-[-0.025em]">{q.options[q.correct_option]}</p>
        {why && <p className="mt-2.5 text-[14px] leading-relaxed text-card-muted">{why}</p>}
        <Footer>Tap to flip back</Footer>
      </div>
    </Shell>
  );
}
