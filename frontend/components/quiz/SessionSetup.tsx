'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import {
  catalogCount,
  catalogDifficulties,
  catalogModules,
  catalogSubjects,
  useCatalog,
} from '@/lib/questions';
import { getDifficultyLabel } from '@/lib/utils';
import { BottomBar, PrimaryButton } from './QuizParts';

export interface SetupChoice {
  subjects: string[];
  difficulties: string[];
  modules: string[];
  count: number;
}

/** URL query used by every session page (?subjects=&difficulty=&module=&count=) */
export function choiceToQuery(c: SetupChoice) {
  const p = new URLSearchParams();
  p.set('subjects', c.subjects.length ? c.subjects.join(',') : 'all');
  p.set('difficulty', c.difficulties.length ? c.difficulties.join(',') : 'all');
  p.set('module', c.modules.length ? c.modules.join(',') : 'all');
  p.set('count', String(c.count));
  return p.toString();
}

export function queryToChoice(sp: URLSearchParams): SetupChoice {
  const list = (v: string | null) => (!v || v === 'all' ? [] : v.split(','));
  return {
    subjects: list(sp.get('subjects')),
    difficulties: list(sp.get('difficulty')),
    modules: list(sp.get('module')),
    count: Math.max(1, parseInt(sp.get('count') || '10', 10) || 10),
  };
}

function Chip({
  active,
  onClick,
  children,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`min-h-[40px] rounded-full border px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-40 ${
        active
          ? 'border-accent bg-accent text-white'
          : 'border-border bg-bg-surface text-text-primary hover:border-accent/40'
      }`}
    >
      {children}
    </button>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-text-secondary">{title}</h2>
        {hint && <span className="text-xs text-text-secondary">{hint}</span>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

export default function SessionSetup({
  title,
  subtitle,
  sizes,
  startLabel,
  onStart,
  extra,
  after,
}: {
  title: string;
  subtitle: string;
  sizes: number[];
  startLabel: (count: number) => string;
  onStart: (choice: SetupChoice) => void;
  extra?: React.ReactNode;
  after?: React.ReactNode;
}) {
  const { rows, error } = useCatalog();
  const { purchasedModules, isPremium } = useUser();
  const catalog = useMemo(() => rows ?? [], [rows]);

  const [modules, setModules] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [difficulties, setDifficulties] = useState<string[]>([]);
  const [size, setSize] = useState(sizes[Math.min(1, sizes.length - 1)]);

  const toggle = (list: string[], v: string, set: (x: string[]) => void) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const moduleList = useMemo(() => catalogModules(catalog), [catalog]);
  // Subjects/difficulties narrow down to the chosen modules.
  const subjectList = useMemo(() => catalogSubjects(catalog, { modules }), [catalog, modules]);
  const difficultyList = useMemo(() => catalogDifficulties(catalog, { modules, subjects }), [catalog, modules, subjects]);
  const available = useMemo(
    () => catalogCount(catalog, { modules, subjects, difficulties }),
    [catalog, modules, subjects, difficulties],
  );
  const count = Math.min(size, available);

  const lockedPicked = modules.length
    ? modules.some((m) => !purchasedModules.includes(m))
    : !isPremium;

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-32 sm:px-6 md:pb-12">
      <h1 className="font-heading text-2xl font-bold text-text-primary md:text-3xl">{title}</h1>
      <p className="mt-1 mb-6 text-sm text-text-secondary">{subtitle}</p>

      {extra}

      {error && (
        <p role="alert" className="mb-6 rounded-lg border border-error/30 bg-error/10 px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}

      {rows === null && !error ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-full bg-bg-surface" />
          ))}
        </div>
      ) : (
        <>
          <Section title="Module" hint={modules.length ? `${modules.length} selected` : 'All'}>
            {moduleList.map((m) => (
              <Chip key={m.name} active={modules.includes(m.name)} onClick={() => toggle(modules, m.name, setModules)}>
                <span className="inline-flex items-center gap-1.5">
                  {!purchasedModules.includes(m.name) && <Lock className="h-3 w-3 opacity-60" />}
                  {m.name.replace(' Module', '')}
                </span>
              </Chip>
            ))}
          </Section>

          <Section title="Subject" hint={subjects.length ? `${subjects.length} selected` : 'All'}>
            {subjectList.map((s) => (
              <Chip key={s.name} active={subjects.includes(s.name)} onClick={() => toggle(subjects, s.name, setSubjects)}>
                {s.name} <span className="opacity-60">{s.count}</span>
              </Chip>
            ))}
          </Section>

          <Section title="Difficulty" hint={difficulties.length ? undefined : 'All'}>
            {difficultyList.map((d) => (
              <Chip
                key={d.name}
                active={difficulties.includes(d.name)}
                onClick={() => toggle(difficulties, d.name, setDifficulties)}
              >
                {getDifficultyLabel(d.name)} <span className="opacity-60">{d.count}</span>
              </Chip>
            ))}
          </Section>

          <Section title="Questions" hint={`${available} available`}>
            {sizes.map((n) => (
              <Chip key={n} active={size === n} onClick={() => setSize(n)} disabled={n > available && n !== sizes[0]}>
                {n}
              </Chip>
            ))}
          </Section>

          {lockedPicked && (
            <p className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-bg-surface px-3 py-2.5 text-xs text-text-secondary">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Locked modules give 5 questions per subject.{' '}
                <Link href="/pricing" className="font-semibold text-accent">
                  Unlock modules
                </Link>
              </span>
            </p>
          )}
        </>
      )}

      {after}

      <BottomBar>
        <PrimaryButton
          disabled={!rows || count === 0}
          onClick={() => onStart({ modules, subjects, difficulties, count })}
        >
          {startLabel(count)}
        </PrimaryButton>
      </BottomBar>
    </div>
  );
}
