'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Lock, Stethoscope } from 'lucide-react';
import { SUBJECT_ICON } from './FlashFaces';
import { useUser } from '@/hooks/useUser';
import {
  catalogCount,
  catalogDifficulties,
  catalogModules,
  catalogSubjects,
  catalogTopics,
  useCatalog,
} from '@/lib/questions';
import { MODULES, moduleLabel } from '@/lib/pricing';
import { getDifficultyLabel } from '@/lib/utils';
import { BottomBar, PrimaryButton } from './QuizParts';

export interface SetupChoice {
  subjects: string[];
  topics: string[];
  difficulties: string[];
  modules: string[];
  count: number;
}

/** URL query used by every session page (?subjects=&topics=&difficulty=&module=&count=) */
export function choiceToQuery(c: SetupChoice) {
  const p = new URLSearchParams();
  p.set('subjects', c.subjects.length ? c.subjects.join(',') : 'all');
  if (c.topics.length) p.set('topics', c.topics.map(encodeURIComponent).join(','));
  p.set('difficulty', c.difficulties.length ? c.difficulties.join(',') : 'all');
  p.set('module', c.modules.length ? c.modules.join(',') : 'all');
  p.set('count', String(c.count));
  return p.toString();
}

export function queryToChoice(sp: URLSearchParams): SetupChoice {
  const list = (v: string | null) => (!v || v === 'all' ? [] : v.split(','));
  return {
    subjects: list(sp.get('subjects')),
    topics: list(sp.get('topics')).map(decodeURIComponent),
    difficulties: list(sp.get('difficulty')),
    modules: list(sp.get('module')),
    count: Math.max(1, parseInt(sp.get('count') || '10', 10) || 10),
  };
}

function Step({
  n,
  title,
  status,
  onClear,
  children,
}: {
  n: string;
  title: string;
  status: string;
  onClear?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center gap-3">
        <span className="label-mono tabular">{n}</span>
        <h2 className="display text-[22px] text-text-primary">{title}</h2>
        <span className="ml-auto flex items-center gap-2">
          <span className="label-mono">{status}</span>
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="label-mono rounded-full border border-border px-2 py-0.5 hover:!text-text-primary"
            >
              Clear
            </button>
          )}
        </span>
      </div>
      {children}
    </section>
  );
}

/** Equal-width segmented control (single choice). */
function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: React.ReactNode; sub?: React.ReactNode; disabled?: boolean }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-2xl border border-border p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={`flex min-h-[48px] flex-1 flex-col items-center justify-center rounded-xl px-1 text-sm font-semibold transition-colors disabled:opacity-35 ${
              active ? 'btn-solid' : 'text-text-primary hover:bg-bg-surface-hover'
            }`}
          >
            {o.label}
            {o.sub !== undefined && <span className={`text-[11px] font-medium tabular-nums ${active ? 'opacity-70' : 'text-text-secondary'}`}>{o.sub}</span>}
          </button>
        );
      })}
    </div>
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
  const [topics, setTopics] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<string>('all');
  const difficulties = useMemo(() => (difficulty === 'all' ? [] : [difficulty]), [difficulty]);
  const [size, setSize] = useState(sizes[Math.min(1, sizes.length - 1)]);

  const toggle = (list: string[], v: string, set: (x: string[]) => void) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  // Sellable order (Module 01, 02, ...); anything else in the bank goes last.
  const moduleList = useMemo(() => {
    const order = (id: string) => {
      const i = MODULES.findIndex((m) => m.id === id);
      return i < 0 ? MODULES.length : i;
    };
    return catalogModules(catalog).sort((a, b) => order(a.name) - order(b.name) || a.name.localeCompare(b.name));
  }, [catalog]);
  const blockOf = (id: string) => MODULES.find((m) => m.id === id)?.block;
  // Each step narrows down to what's picked before it.
  const subjectList = useMemo(() => catalogSubjects(catalog, { modules }), [catalog, modules]);
  const topicList = useMemo(
    () => (subjects.length ? catalogTopics(catalog, { modules, subjects }) : []),
    [catalog, modules, subjects],
  );
  // Topics that no longer fit the picked modules/subjects drop out.
  const activeTopics = useMemo(() => topics.filter((t) => topicList.some((x) => x.name === t)), [topics, topicList]);
  const difficultyList = useMemo(
    () => catalogDifficulties(catalog, { modules, subjects, topics: activeTopics }),
    [catalog, modules, subjects, activeTopics],
  );
  const available = useMemo(
    () => catalogCount(catalog, { modules, subjects, topics: activeTopics, difficulties }),
    [catalog, modules, subjects, activeTopics, difficulties],
  );
  const count = Math.min(size, available);

  const lockedPicked = modules.length
    ? modules.some((m) => !purchasedModules.includes(m))
    : !isPremium;

  return (
    <div className="mx-auto max-w-2xl px-4 pt-5 pb-32 sm:px-6 md:pb-12">
      {/* The tab bar already says where you are — no big page title on phones */}
      <h1 className="sr-only">{title}</h1>
      <p className="sr-only">{subtitle}</p>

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
          <Step
            n="01"
            title="Module"
            status={modules.length ? `${modules.length} picked` : 'All'}
            onClear={modules.length ? () => setModules([]) : undefined}
          >
            <div className="swipe-row">
              {moduleList.map((m) => {
                const active = modules.includes(m.name);
                const locked = !purchasedModules.includes(m.name);
                return (
                  <button
                    key={m.name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggle(modules, m.name, setModules)}
                    className={`flex h-[112px] w-[44%] max-w-[180px] flex-col rounded-[22px] border p-3.5 text-left transition-colors ${
                      active ? 'btn-solid border-transparent' : 'border-border bg-bg-surface hover:border-text-secondary'
                    }`}
                  >
                    <span className="flex w-full items-center justify-between">
                      <span className={`text-[12px] font-semibold ${active ? 'opacity-70' : 'text-text-secondary'}`}>
                        {blockOf(m.name) ? `${blockOf(m.name)} · ` : ''}
                        {locked ? 'Locked' : 'Owned'}
                      </span>
                      {active ? <Check className="h-4 w-4" /> : locked ? <Lock className="h-3.5 w-3.5 text-text-secondary" /> : null}
                    </span>
                    <span className={`display mt-auto leading-[1.05] ${moduleLabel(m.name).length > 18 ? 'text-[16px]' : 'text-[19px]'}`}>
                      {/* non-breaking hyphen keeps "-I" on the same line */}
                      {moduleLabel(m.name).replace(/-(?=I+$)/, '\u2011')}
                    </span>
                    <span className={`mt-1 text-xs tabular-nums ${active ? 'opacity-70' : 'text-text-secondary'}`}>{m.count} MCQs</span>
                  </button>
                );
              })}
            </div>
          </Step>

          <Step
            n="02"
            title="Subject"
            status={subjects.length ? `${subjects.length} picked` : 'All'}
            onClear={subjects.length ? () => setSubjects([]) : undefined}
          >
            <div className="grid grid-cols-2 gap-2">
              {subjectList.map((sub) => {
                const active = subjects.includes(sub.name);
                const Icon = SUBJECT_ICON[sub.name] ?? Stethoscope;
                return (
                  <button
                    key={sub.name}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggle(subjects, sub.name, setSubjects)}
                    className={`flex min-h-[60px] items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors ${
                      active ? 'btn-solid border-transparent' : 'border-border hover:border-text-secondary'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        active ? 'bg-bg-primary/15' : 'bg-bg-surface'
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold leading-tight">
                        {/^community medicine$/i.test(sub.name) ? 'Community Med.' : sub.name === 'Pathology & Microbiology' ? 'Patho & Micro' : sub.name}
                      </span>
                      <span className={`block text-xs tabular-nums ${active ? 'opacity-70' : 'text-text-secondary'}`}>{sub.count}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Step>

          {topicList.length > 0 && (
            <Step
              n="03"
              title="Topic"
              status={activeTopics.length ? `${activeTopics.length} picked` : 'All'}
              onClear={activeTopics.length ? () => setTopics([]) : undefined}
            >
              <div className="flex flex-wrap gap-2">
                {topicList.map((t) => {
                  const active = activeTopics.includes(t.name);
                  return (
                    <button
                      key={t.name}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggle(activeTopics, t.name, setTopics)}
                      className={`flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-left text-sm font-medium transition-colors ${
                        active ? 'btn-solid border-transparent' : 'border-border text-text-primary hover:border-text-secondary'
                      }`}
                    >
                      {t.name}
                      <span className={`text-xs tabular-nums ${active ? 'opacity-70' : 'text-text-secondary'}`}>{t.count}</span>
                    </button>
                  );
                })}
              </div>
            </Step>
          )}

          <Step
            n={topicList.length ? '04' : '03'}
            title="Difficulty"
            status={difficulty === 'all' ? 'All' : getDifficultyLabel(difficulty)}
          >
            <Segmented
              label="Difficulty"
              value={difficulty}
              onChange={setDifficulty}
              options={[
                { value: 'all', label: 'All', sub: catalogCount(catalog, { modules, subjects, topics: activeTopics }) },
                ...difficultyList.map((d) => ({ value: d.name, label: getDifficultyLabel(d.name), sub: d.count })),
              ]}
            />
          </Step>

          <Step n={topicList.length ? '05' : '04'} title="Questions" status={`${available} available`}>
            <Segmented
              label="Number of questions"
              value={size}
              onChange={setSize}
              options={sizes.map((n) => ({ value: n, label: String(n), disabled: n > available && n !== sizes[0] }))}
            />
          </Step>

          {lockedPicked && (
            <p className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-bg-surface px-3 py-2.5 text-xs text-text-secondary">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Locked modules give 5 questions per subject.{' '}
                <Link href="/pricing" className="font-semibold text-text-primary underline underline-offset-4">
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
          onClick={() => onStart({ modules, subjects, topics: activeTopics, difficulties, count })}
        >
          {startLabel(count)}
        </PrimaryButton>
      </BottomBar>
    </div>
  );
}
