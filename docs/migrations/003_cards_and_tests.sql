-- ============================================================================
-- 003 — Cards deck source + timed tests
-- ----------------------------------------------------------------------------
-- * flashcards.source: 'wrong' (auto-added after a wrong answer) or 'saved'
--   (user tapped "Add to Cards")
-- * test_results: one row per submitted timed test (score, time, answers)
-- * my_test_questions(test_id): full questions of one of MY tests, for review
--
-- Run on STAGING first, then PRODUCTION before this code goes live.
-- Safe to re-run.
-- ============================================================================

BEGIN;

-- ── 1. Where a card came from ───────────────────────────────────────────────
ALTER TABLE public.flashcards
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'saved';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'flashcards_source_check') THEN
    ALTER TABLE public.flashcards
      ADD CONSTRAINT flashcards_source_check CHECK (source IN ('saved', 'wrong'));
  END IF;
END $$;

-- ── 2. Test results ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.test_results (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_count     integer NOT NULL CHECK (question_count > 0),
  correct_count      integer NOT NULL CHECK (correct_count >= 0),
  duration_seconds   integer NOT NULL CHECK (duration_seconds >= 0),
  time_limit_seconds integer,
  filters            jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- [{ "question_id": "...", "selected": "b" | null, "correct": true|false, "flagged": bool }]
  answers            jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at         timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.test_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own test results"   ON public.test_results;
DROP POLICY IF EXISTS "Users can insert own test results" ON public.test_results;

CREATE POLICY "Users can read own test results"
  ON public.test_results FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own test results"
  ON public.test_results FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_test_results_user ON public.test_results(user_id, created_at DESC);

GRANT SELECT, INSERT ON TABLE public.test_results TO authenticated;

-- ── 3. Questions of one of my tests (for the review screen) ────────────────
CREATE OR REPLACE FUNCTION public.my_test_questions(p_test_id uuid)
RETURNS SETOF public.questions
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.*
  FROM public.test_results t
  CROSS JOIN LATERAL jsonb_array_elements(t.answers) a
  JOIN public.questions q ON q.id = a->>'question_id'
  WHERE t.id = p_test_id
    AND t.user_id = auth.uid();
$$;

REVOKE ALL     ON FUNCTION public.my_test_questions(uuid) FROM public;
REVOKE EXECUTE ON FUNCTION public.my_test_questions(uuid) FROM anon;
GRANT  EXECUTE ON FUNCTION public.my_test_questions(uuid) TO authenticated;

COMMIT;
