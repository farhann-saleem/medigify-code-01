'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { MCQ, SubjectInfo } from '@/lib/types';
import { isOfflineError, offlineCatalog, offlineQuestionsById, pickOfflineQuestions } from '@/lib/offlineBank';

/**
 * Question bank access. The bank lives in Supabase and is NOT shipped to the
 * browser; these helpers call database functions that only return what the
 * current user is allowed to see (see docs/database/migrations/002_lock_questions.sql).
 */

export interface CatalogRow {
  block: string | null;
  module: string;
  subject: string;
  topic: string | null;
  difficulty: string;
  academic_year: number | null;
  n: number;
}

export interface CatalogFilters {
  subjects?: string[];
  topics?: string[];
  difficulties?: string[];
  modules?: string[];
  academicYear?: number | null;
}

// ── Catalog (counts only) ──────────────────────────────────────────────────

const CATALOG_CACHE_KEY = 'medigify-catalog-v2';
const CATALOG_MAX_AGE_MS = 6 * 60 * 60 * 1000;
let catalogPromise: Promise<CatalogRow[]> | null = null;

function readCachedCatalog(): CatalogRow[] | null {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const { at, rows } = JSON.parse(raw) as { at: number; rows: CatalogRow[] };
    return Date.now() - at < CATALOG_MAX_AGE_MS ? rows : null;
  } catch {
    return null;
  }
}

export function fetchCatalog(): Promise<CatalogRow[]> {
  if (!catalogPromise) {
    catalogPromise = (async () => {
      const { data, error } = await createClient().rpc('question_catalog');
      if (error) {
        catalogPromise = null;
        // No connection: count what's saved on this phone instead.
        if (isOfflineError(error)) {
          const local = await offlineCatalog();
          if (local.length) return local;
        }
        throw error;
      }
      const rows = (data ?? []) as CatalogRow[];
      try {
        localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({ at: Date.now(), rows }));
      } catch {
        /* ignore */
      }
      return rows;
    })();
  }
  return catalogPromise;
}

/** Catalog counts; instant from device cache when available, refreshed in background. */
export function useCatalog() {
  const [rows, setRows] = useState<CatalogRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void Promise.resolve().then(() => {
      const cached = readCachedCatalog();
      if (cached && alive) setRows(cached);
    });
    fetchCatalog()
      .then((fresh) => alive && setRows(fresh))
      .catch(() => alive && setError('Could not load questions. Check your connection.'));
    return () => {
      alive = false;
    };
  }, []);

  return { rows, error, isLoading: rows === null && !error };
}

function matches(row: CatalogRow, f: CatalogFilters) {
  if (f.subjects?.length && !f.subjects.includes(row.subject)) return false;
  if (f.topics?.length && !f.topics.includes(row.topic ?? '')) return false;
  if (f.difficulties?.length && !f.difficulties.includes(row.difficulty)) return false;
  if (f.modules?.length && !f.modules.includes(row.module)) return false;
  if (f.academicYear != null && row.academic_year !== f.academicYear) return false;
  return true;
}

export function catalogCount(rows: CatalogRow[], f: CatalogFilters = {}) {
  return rows.reduce((sum, r) => (matches(r, f) ? sum + r.n : sum), 0);
}

function groupCounts(rows: CatalogRow[], key: 'module' | 'subject' | 'topic' | 'difficulty', f: CatalogFilters = {}) {
  const map = new Map<string, number>();
  rows.forEach((r) => {
    const k = r[key];
    if (k && matches(r, f)) map.set(k, (map.get(k) ?? 0) + r.n);
  });
  return map;
}

export function catalogSubjects(rows: CatalogRow[], f?: CatalogFilters): SubjectInfo[] {
  return [...groupCounts(rows, 'subject', f)]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function catalogModules(rows: CatalogRow[], f?: CatalogFilters): SubjectInfo[] {
  return [...groupCounts(rows, 'module', f)]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function catalogTopics(rows: CatalogRow[], f?: CatalogFilters): SubjectInfo[] {
  return [...groupCounts(rows, 'topic', f)]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function catalogDifficulties(rows: CatalogRow[], f?: CatalogFilters): SubjectInfo[] {
  const map = groupCounts(rows, 'difficulty', f);
  return ['easy', 'moderate', 'hard'].filter((d) => map.has(d)).map((d) => ({ name: d, count: map.get(d)! }));
}

// ── Practice session ───────────────────────────────────────────────────────

export async function pickPracticeQuestions(opts: {
  modules?: string[];
  subjects?: string[];
  topics?: string[];
  difficulties?: string[];
  count: number;
}): Promise<MCQ[]> {
  const { data, error } = await createClient().rpc('pick_practice_questions', {
    p_modules: opts.modules?.length ? opts.modules : null,
    p_subjects: opts.subjects?.length ? opts.subjects : null,
    p_difficulties: opts.difficulties?.length ? opts.difficulties : null,
    p_count: opts.count,
    p_topics: opts.topics?.length ? opts.topics : null,
  });
  if (error) {
    // No connection: practise from the MCQs saved on this phone.
    if (isOfflineError(error)) {
      const local = await pickOfflineQuestions(opts);
      if (local.length) return local;
    }
    throw error;
  }
  return (data ?? []) as MCQ[];
}

// ── Flashcards ─────────────────────────────────────────────────────────────

export async function fetchFlashcardQuestions(): Promise<Map<string, MCQ>> {
  const { data, error } = await createClient().rpc('my_flashcard_questions');
  if (error) throw error;
  return new Map(((data ?? []) as MCQ[]).map((q) => [q.id, q]));
}

/** Offline fallback for cards: the saved questions this phone already has. */
export function flashcardQuestionsOffline(ids: string[]) {
  return offlineQuestionsById(ids);
}

// ── Dashboard stats ────────────────────────────────────────────────────────

export interface MyStats {
  total: number;
  correct: number;
  unique_attempted: number;
  by_subject: { subject: string; total: number; correct: number; unique_attempted: number }[];
  /** ISO dates (YYYY-MM-DD) with activity, newest first, in the user's timezone. */
  active_days: string[];
}

export async function fetchMyStats(): Promise<MyStats> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Karachi';
  const { data, error } = await createClient().rpc('my_stats', { tz });
  if (error) throw error;
  return data as MyStats;
}

/** Consecutive-day streak ending today or yesterday. */
export function streakFromDays(days: string[], today = new Date()): number {
  if (!days.length) return 0;
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const set = new Set(days);
  const cursor = new Date(today);
  if (!set.has(iso(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!set.has(iso(cursor))) return 0;
  }
  let streak = 0;
  while (set.has(iso(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
