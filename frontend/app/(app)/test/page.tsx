'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Clock } from 'lucide-react';
import TestHistoryList from '@/components/quiz/TestHistoryList';
import SessionSetup, { choiceToQuery } from '@/components/quiz/SessionSetup';
import { useUser } from '@/hooks/useUser';
import { SECONDS_PER_QUESTION, clearRunningTest, fetchRecentTests, type TestResultRow } from '@/lib/tests';

function RecentTests() {
  const { user } = useUser();
  const [rows, setRows] = useState<TestResultRow[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    fetchRecentTests(3).then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, [user]);

  if (!user || !rows?.length) return null;

  return (
    <section className="mb-6">
      <div className="mb-2.5 flex items-baseline justify-between">
        <h2 className="label-mono">Your results</h2>
        <Link href="/test/history" className="label-mono hover:!text-text-primary">All results →</Link>
      </div>
      <TestHistoryList rows={rows} />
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
        <>
        <RecentTests />
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-border p-4">
          <Clock className="h-5 w-5 shrink-0 text-text-primary" />
          <p className="text-sm text-text-secondary">
            <span className="font-semibold text-text-primary">Exam conditions.</span> 1 minute per question, answers shown
            only after you submit.
          </p>
        </div>
        </>
      }
    />
  );
}
