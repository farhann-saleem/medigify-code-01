'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { hideTabsOn } from '@/components/app/appNav';
import { CheckCircle2, X, XCircle } from 'lucide-react';
import type { MCQ, MCQExplanation } from '@/lib/types';
import { getDifficultyColor, getDifficultyLabel } from '@/lib/utils';

type OptionKey = keyof MCQ['options'];

export function optionKeys(q: MCQ) {
  return (Object.keys(q.options) as OptionKey[]).filter((k) => q.options[k]);
}

/* ── Top: progress + exit ───────────────────────────────────────────────── */
export function SessionHeader({
  index,
  total,
  exitHref,
  onExit,
  right,
}: {
  index: number;
  total: number;
  exitHref: string;
  onExit?: () => void;
  right?: React.ReactNode;
}) {
  const pct = total > 0 ? ((index + 1) / total) * 100 : 0;
  return (
    <div className="mb-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-text-secondary tabular-nums">
          {index + 1} / {total}
        </span>
        <div className="flex items-center gap-1">
          {right}
          <Link
            href={exitHref}
            onClick={onExit}
            aria-label="Exit"
            className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-text-secondary hover:bg-bg-surface-hover hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </Link>
        </div>
      </div>
      <div className="h-1.5 w-full rounded-full bg-border">
        <div className="h-1.5 rounded-full bg-accent transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ── Question text + tags ───────────────────────────────────────────────── */
export function QuestionStem({ question }: { question: MCQ }) {
  const diff = question.difficulty ? getDifficultyColor(question.difficulty) : null;
  return (
    <div className="mb-5">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-border bg-bg-surface px-2.5 py-1 text-text-secondary">
          {question.subject}
          {question.topic ? ` · ${question.topic}` : ''}
        </span>
        {diff && (
          <span className={`rounded-full border px-2.5 py-1 font-medium ${diff.text} ${diff.bg} ${diff.border}`}>
            {getDifficultyLabel(question.difficulty)}
          </span>
        )}
      </div>
      <p className="text-lg font-medium leading-relaxed text-text-primary">{question.statement}</p>
    </div>
  );
}

/* ── Options ────────────────────────────────────────────────────────────── */
/**
 * reveal=false → just shows the user's choice (tests, before submit)
 * reveal=true  → shows correct / wrong
 */
export function OptionList({
  question,
  selected,
  reveal,
  onSelect,
}: {
  question: MCQ;
  selected: string | null | undefined;
  reveal: boolean;
  onSelect?: (key: string) => void;
}) {
  return (
    <div className="space-y-2.5">
      {optionKeys(question).map((key) => {
        const isSelected = selected === key;
        const isCorrect = key === question.correct_option;

        let style = 'border-border bg-bg-surface hover:border-accent/40';
        let badge = 'border-text-secondary/60 text-text-secondary';
        if (!reveal && isSelected) {
          style = 'border-accent bg-accent/10';
          badge = 'border-accent bg-accent text-white';
        }
        if (reveal) {
          if (isCorrect) {
            style = 'border-success bg-success/10';
            badge = 'border-success bg-success text-white';
          } else if (isSelected) {
            style = 'border-error bg-error/10';
            badge = 'border-error bg-error text-white';
          } else {
            style = 'border-border bg-bg-surface opacity-60';
          }
        }

        return (
          <button
            key={key}
            type="button"
            disabled={!onSelect}
            onClick={() => onSelect?.(key)}
            className={`flex min-h-[52px] w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${style} ${onSelect ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${badge}`}>
              {key.toUpperCase()}
            </span>
            <span className="flex-1 text-[15px] leading-snug text-text-primary">{question.options[key]}</span>
            {reveal && isCorrect && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />}
            {reveal && isSelected && !isCorrect && <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" />}
          </button>
        );
      })}
    </div>
  );
}

/* ── Explanation ────────────────────────────────────────────────────────── */
export function Explanation({ question, selected }: { question: MCQ; selected?: string | null }) {
  const exp = question.explanation as MCQExplanation;
  const correct = question.correct_option;
  const pickedWrong = selected && selected !== correct ? selected : null;
  const others = optionKeys(question).filter((k) => k !== correct && k !== pickedWrong && exp[k]);

  return (
    <div className="space-y-3 rounded-xl border border-border bg-bg-surface p-4">
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-success">
          Correct: {correct.toUpperCase()}. {question.options[correct]}
        </p>
        {exp[correct] && <p className="text-sm leading-relaxed text-text-primary">{exp[correct]}</p>}
      </div>
      {pickedWrong && exp[pickedWrong as keyof MCQExplanation] && (
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-error">
            Your answer: {pickedWrong.toUpperCase()}
          </p>
          <p className="text-sm leading-relaxed text-text-secondary">{exp[pickedWrong as keyof MCQExplanation]}</p>
        </div>
      )}
      {others.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Why the other options are wrong
          </summary>
          <ul className="mt-2 space-y-2">
            {others.map((k) => (
              <li key={k} className="text-sm leading-relaxed text-text-secondary">
                <span className="font-semibold text-text-primary">{k.toUpperCase()}.</span> {exp[k]}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/* ── Bottom action bar (pinned on phones) ───────────────────────────────── */
/**
 * Pinned to the bottom on phones. When the app's bottom tab bar is showing
 * on this screen, it sits just above the tabs instead of under them.
 */
export function BottomBar({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const tabsVisible = !hideTabsOn(pathname);
  const position = tabsVisible
    ? 'bottom-[calc(4rem+env(safe-area-inset-bottom))] pb-3'
    : 'bottom-0 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]';

  return (
    <div
      className={`fixed inset-x-0 z-40 border-t border-border bg-bg-surface px-4 pt-3 ${position} md:static md:z-auto md:mt-6 md:border-0 md:bg-transparent md:p-0`}
    >
      <div className="mx-auto flex max-w-2xl gap-3">{children}</div>
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 font-semibold text-white transition-opacity active:opacity-90 disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  disabled,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-bg-surface px-5 font-semibold text-text-primary transition-colors hover:bg-bg-surface-hover disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}
