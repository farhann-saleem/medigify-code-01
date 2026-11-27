'use client';

import { createClient, getSessionUser } from '@/lib/supabase/client';
import { fetchMyStats, streakFromDays, type MyStats } from '@/lib/questions';
import { fetchRecentTests, type RunningTest, type TestResultRow } from '@/lib/tests';

export const DAILY_GOAL = 20;

export interface HomeData {
  stats: MyStats | null;
  streak: number;
  answeredToday: number;
  /** total cards in the user's deck (they never expire) */
  cardsTotal: number;
  lastTest: TestResultRow | null;
  recentTests: TestResultRow[];
  testsTotal: number;
}

/** Everything the Home screen needs, in parallel. Each part fails soft. */
export async function fetchHomeData(): Promise<HomeData> {
  const supabase = createClient();
  const user = await getSessionUser(supabase);
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);

  const [stats, today, due, tests, testCount] = await Promise.allSettled([
    fetchMyStats(),
    user
      ? supabase
          .from('question_attempts')
          .select('id', { count: 'exact', head: true })
          .gte('created_at', midnight.toISOString())
      : Promise.resolve({ count: 0 }),
    user
      ? supabase.from('flashcards').select('id', { count: 'exact', head: true })
      : Promise.resolve({ count: 0 }),
    fetchRecentTests(5),
    user
      ? supabase.from('test_results').select('id', { count: 'exact', head: true })
      : Promise.resolve({ count: 0 }),
  ]);

  const s = stats.status === 'fulfilled' ? stats.value : null;
  return {
    stats: s,
    streak: s ? streakFromDays(s.active_days ?? []) : 0,
    answeredToday: today.status === 'fulfilled' ? (today.value.count ?? 0) : 0,
    cardsTotal: due.status === 'fulfilled' ? (due.value.count ?? 0) : 0,
    lastTest: tests.status === 'fulfilled' ? (tests.value[0] ?? null) : null,
    recentTests: tests.status === 'fulfilled' ? tests.value : [],
    testsTotal: testCount.status === 'fulfilled' ? (testCount.value.count ?? 0) : 0,
  };
}

/** An unfinished timed test on this device, if any (and still within time). */
export function peekRunningTest(): { url: string; answered: number; total: number; secondsLeft: number } | null {
  try {
    const t = JSON.parse(localStorage.getItem('medigify-running-test-v1') || 'null') as RunningTest | null;
    if (!t?.questions?.length) return null;
    const left = t.timeLimitSec - (Date.now() - t.startedAt) / 1000;
    if (left <= 0) return null;
    return {
      url: `/test/session?${t.paramsKey}`,
      answered: Object.keys(t.answers).length,
      total: t.questions.length,
      secondsLeft: Math.floor(left),
    };
  } catch {
    return null;
  }
}
