'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Clock } from 'lucide-react';
import SessionSetup, { choiceToQuery } from '@/components/quiz/SessionSetup';
import { useUser } from '@/hooks/useUser';
import { SECONDS_PER_QUESTION, clearRunningTest, fetchRecentTests, formatClock, type TestResultRow } from '@/lib/tests';

function RecentTests() {
  const { user } = useUser();
  const [rows, setRows] = useState<TestResultRow[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    fetchRecentTests(5).then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, [user]);

  if (!user || !rows?.length) return null;

  return (
    <section className="mt-2 mb-6">
      <h2 className="mb-2.5 text-sm font-semibold uppercase tracking-wider text-text-secondary">Recent results</h2>
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-bg-surface">
        {rows.map((r) => {
          const pct = Math.round((r.correct_count / r.question_count) * 100);
          const color = pct >= 70 ? 'text-success' : pct >= 50 ? 'text-warning' : 'text-error';
          return (
            <li key={r.id}>
              <Link href={`/test/result/${r.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-bg-surface-hover">
                <span className={`w-12 font-heading text-lg font-bold tabular-nums ${color}`}>{pct}%</span>
                <span className="flex-1 text-sm">
                  <span className="block text-text-primary">
                    {r.correct_count}/{r.question_count} correct
                  </span>
                  <span className="block text-xs text-text-secondary">
                    {new Date(r.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} ·{' '}
                    {formatClock(r.duration_seconds)} min
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-text-secondary" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function TestPage() {
  const router = useRouter();

  return (
    <SessionSetup
      title="Test"
      subtitle="Exam conditions: answers are revealed only after you submit."
      sizes={[10, 20, 40, 60]}
      startLabel={(n) => `Start test · ${n} questions · ${Math.round((n * SECONDS_PER_QUESTION) / 60)} min`}
      onStart={(choice) => {
        clearRunningTest();
        router.push(`/test/session?${choiceToQuery(choice)}`);
      }}
      extra={
        <p className="-mt-3 mb-6 flex items-center gap-2 text-xs text-text-secondary">
          <Clock className="h-3.5 w-3.5" /> 1 minute per question · flag questions and come back to them
        </p>
      }
      after={<RecentTests />}
    />
  );
}
