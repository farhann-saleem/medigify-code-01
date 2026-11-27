'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import TestReview from '@/components/quiz/TestReview';
import { fetchTestResult, type TestResultRow } from '@/lib/tests';
import type { MCQ } from '@/lib/types';

export default function TestResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [data, setData] = useState<{ result: TestResultRow; questions: MCQ[] } | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    fetchTestResult(id).then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [id]);

  if (data === undefined) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="mb-6 font-medium text-text-primary">This result could not be found.</p>
        <Link href="/test" className="font-semibold text-accent">Back to Test</Link>
      </div>
    );
  }

  return (
    <TestReview
      questions={data.questions}
      answers={data.result.answers}
      durationSec={data.result.duration_seconds}
      saved="saved"
      resultId={id}
    />
  );
}
