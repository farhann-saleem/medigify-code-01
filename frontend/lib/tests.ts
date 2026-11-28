'use client';

import { createClient, getSessionUser } from '@/lib/supabase/client';
import { addToCards } from '@/lib/cards';
import { isOfflineError, offlineUserId, queueWrite } from '@/lib/offlineBank';
import type { MCQ } from '@/lib/types';

export const SECONDS_PER_QUESTION = 60;

export interface TestAnswer {
  question_id: string;
  selected: string | null;
  correct: boolean;
  flagged: boolean;
}

export interface RunningTest {
  paramsKey: string;
  questions: MCQ[];
  answers: Record<string, string>;
  flagged: string[];
  index: number;
  startedAt: number;
  timeLimitSec: number;
}

export interface TestResultRow {
  id: string;
  question_count: number;
  correct_count: number;
  duration_seconds: number;
  time_limit_seconds: number | null;
  filters: Record<string, unknown>;
  answers: TestAnswer[];
  created_at: string;
}

// ── In-progress test saved on device (survives refresh / iOS app kill) ─────
const KEY = 'medigify-running-test-v1';

export function loadRunningTest(paramsKey: string): RunningTest | null {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || 'null') as RunningTest | null;
    if (!t || t.paramsKey !== paramsKey || !t.questions?.length) return null;
    // Abandoned for more than a day past its time limit → drop it.
    if (Date.now() - t.startedAt > (t.timeLimitSec + 86_400) * 1000) return null;
    return t;
  } catch {
    return null;
  }
}

export function saveRunningTest(t: RunningTest) {
  try {
    localStorage.setItem(KEY, JSON.stringify(t));
  } catch {
    /* ignore */
  }
}

export function clearRunningTest() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

// ── Submit ─────────────────────────────────────────────────────────────────
export function scoreTest(t: RunningTest): TestAnswer[] {
  return t.questions.map((q) => {
    const selected = t.answers[q.id] ?? null;
    return {
      question_id: q.id,
      selected,
      correct: selected === q.correct_option,
      flagged: t.flagged.includes(q.id),
    };
  });
}

/**
 * Saves the test (when logged in): attempts for stats, a test_results row,
 * and wrong/skipped questions into the Cards deck. Returns the result id.
 */
export async function submitTest(t: RunningTest, answers: TestAnswer[], durationSec: number, filters: Record<string, unknown>) {
  const answered = answers.filter((a) => a.selected);
  const attemptRows = (userId: string) =>
    answered.map((a) => ({
      user_id: userId,
      question_id: a.question_id,
      selected_option: a.selected,
      is_correct: a.correct,
      time_spent_seconds: Math.round(durationSec / Math.max(1, answers.length)),
      mode: 'test',
    }));
  const resultRow = (userId: string) => ({
    user_id: userId,
    question_count: answers.length,
    correct_count: answers.filter((a) => a.correct).length,
    duration_seconds: durationSec,
    time_limit_seconds: t.timeLimitSec,
    filters,
    answers,
  });

  // No connection: keep the test on the phone and send it when back online.
  const queue = async () => {
    const userId = await offlineUserId();
    if (!userId) return null;
    if (answered.length) await queueWrite('question_attempts', attemptRows(userId));
    await queueWrite('test_results', [resultRow(userId)]);
    return null;
  };
  if (typeof navigator !== 'undefined' && !navigator.onLine) return queue();

  const supabase = createClient();
  const user = await getSessionUser(supabase);
  if (!user) return null;

  if (answered.length) {
    const { error } = await supabase.from('question_attempts').insert(attemptRows(user.id));
    if (error && isOfflineError(error)) return queue();
    if (error) console.error('[Medigify] test attempts failed:', error.message);
  }

  const { data, error } = await supabase.from('test_results').insert(resultRow(user.id)).select('id').single();
  if (error) console.error('[Medigify] test result failed:', error.message);

  const missed = t.questions.filter((q) => !answers.find((a) => a.question_id === q.id)?.correct);
  if (missed.length) void addToCards(missed, 'wrong');

  return data?.id ?? null;
}

// ── History ────────────────────────────────────────────────────────────────
export async function fetchRecentTests(limit = 5): Promise<TestResultRow[]> {
  const { data, error } = await createClient()
    .from('test_results')
    .select('id, question_count, correct_count, duration_seconds, time_limit_seconds, filters, answers, created_at')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data ?? []) as TestResultRow[];
}

export async function fetchTestResult(id: string): Promise<{ result: TestResultRow; questions: MCQ[] } | null> {
  const supabase = createClient();
  const [{ data: result }, { data: qs }] = await Promise.all([
    supabase
      .from('test_results')
      .select('id, question_count, correct_count, duration_seconds, time_limit_seconds, filters, answers, created_at')
      .eq('id', id)
      .single(),
    supabase.rpc('my_test_questions', { p_test_id: id }),
  ]);
  if (!result) return null;
  const byId = new Map(((qs ?? []) as MCQ[]).map((q) => [q.id, q]));
  const ordered = (result as TestResultRow).answers.map((a) => byId.get(a.question_id)).filter(Boolean) as MCQ[];
  return { result: result as TestResultRow, questions: ordered };
}

export function formatClock(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
