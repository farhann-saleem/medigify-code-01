'use client';

import Link from 'next/link';
import { ChevronRight, RotateCcw } from 'lucide-react';
import { formatClock, type TestResultRow } from '@/lib/tests';
import { moduleLabel } from '@/lib/pricing';

/** Saved test results. Tap a row to review it; ↻ retakes the same questions. */
export default function TestHistoryList({ rows }: { rows: TestResultRow[] }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
      {rows.map((r) => {
        const pct = Math.round((r.correct_count / r.question_count) * 100);
        const subjects = Array.isArray(r.filters?.subjects) ? (r.filters.subjects as string[]) : [];
        const modules = Array.isArray(r.filters?.modules) ? (r.filters.modules as string[]) : [];
        const scope = subjects.length ? subjects.join(', ') : modules.length ? modules.map(moduleLabel).join(', ') : 'All subjects';
        return (
          <li key={r.id} className="flex items-center">
            <Link href={`/test/result/${r.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 hover:bg-bg-surface-hover">
              <span className="display tabular w-14 text-[28px] text-text-primary">{pct}%</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-text-primary">
                  {r.correct_count}/{r.question_count} correct · {scope}
                </span>
                <span className="block text-xs text-text-secondary">
                  {new Date(r.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} ·{' '}
                  {formatClock(r.duration_seconds)} min
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-text-secondary" />
            </Link>
            <Link
              href={`/test/session?retake=${r.id}`}
              aria-label="Retake this test"
              className="mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border text-text-primary hover:bg-bg-surface-hover"
            >
              <RotateCcw className="h-4 w-4" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
