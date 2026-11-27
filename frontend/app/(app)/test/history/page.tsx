'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import TestHistoryList from '@/components/quiz/TestHistoryList';
import { fetchRecentTests, type TestResultRow } from '@/lib/tests';

export default function TestHistoryPage() {
  const [rows, setRows] = useState<TestResultRow[] | null>(null);

  useEffect(() => {
    let alive = true;
    fetchRecentTests(200).then((r) => alive && setRows(r));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-4 pt-5 pb-12 sm:px-6">
      <Link href="/test" className="label-mono mb-4 inline-flex items-center gap-1.5 hover:!text-text-primary">
        <ArrowLeft className="h-3.5 w-3.5" /> Test
      </Link>
      <h1 className="display text-[40px] text-text-primary">All results</h1>
      <p className="mt-1 mb-5 text-sm text-text-secondary">
        Every test you have taken. Open one to review it, or ↻ to retake the same questions.
      </p>
      {rows === null ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-bg-surface" />
          ))}
        </div>
      ) : rows.length ? (
        <TestHistoryList rows={rows} />
      ) : (
        <p className="rounded-2xl border border-border p-6 text-center text-sm text-text-secondary">
          No tests yet. <Link href="/test" className="font-semibold text-text-primary underline underline-offset-4">Take your first one</Link>.
        </p>
      )}
    </div>
  );
}
