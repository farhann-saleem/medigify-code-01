-- ============================================================================
-- 002 — Lock the question bank + server-side helpers
-- ----------------------------------------------------------------------------
-- Before: `questions` was readable by anyone holding the public (anon) key,
-- and the whole bank (answers included) shipped inside the website's JS.
-- After:  browsers can't read `questions` directly. They call these functions,
--         which only return what the user is allowed to see:
--
--   question_catalog()          counts per module/subject/difficulty (no content)
--   pick_practice_questions()   a practice session, respecting owned modules,
--                               module expiry and the free 5-per-subject limit
--   my_stats(tz)                dashboard numbers, computed in the database
--                               (no 1000-row limit)
--   my_flashcard_questions()    full questions for the user's saved flashcards
--
-- Run on STAGING first, then PRODUCTION. Safe on production right away:
-- the current live code never reads `questions` (it uses the bundled JSON),
-- so locking it changes nothing for users and closes the public-read leak.
-- The new app code that CALLS these functions must not go live before this
-- has run on production. Safe to re-run.
-- ============================================================================

BEGIN;

-- ── 1. Lock direct access ───────────────────────────────────────────────────
DROP POLICY IF EXISTS "Questions are publicly readable" ON public.questions;
REVOKE ALL ON TABLE public.questions FROM anon, authenticated;
-- RLS stays enabled with no policies → only the server (secret key) and the
-- SECURITY DEFINER functions below can read it.

-- ── 2. Helper: modules the current user owns and that haven't expired ──────
CREATE OR REPLACE FUNCTION public.my_active_modules()
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(m), '{}')
  FROM public.profiles p,
       unnest(COALESCE(p.purchased_modules, '{}')) AS m
  WHERE p.id = auth.uid()
    AND (
      p.modules_expiry IS NULL
      OR p.modules_expiry->>m IS NULL
      OR (p.modules_expiry->>m)::timestamptz > now()
    );
$$;

-- ── 3. Catalog counts (public metadata, no question content) ───────────────
CREATE OR REPLACE FUNCTION public.question_catalog()
RETURNS TABLE (module text, subject text, difficulty text, academic_year integer, n integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.module, q.subject, q.difficulty, q.academic_year, count(*)::integer
  FROM public.questions q
  GROUP BY 1, 2, 3, 4
  ORDER BY 1, 2, 3, 4;
$$;

-- ── 4. Pick a practice session ──────────────────────────────────────────────
-- Owned (non-expired) modules: unlimited. Everything else: 5 per subject.
-- NULL / empty filter arrays mean "all".
CREATE OR REPLACE FUNCTION public.pick_practice_questions(
  p_modules      text[] DEFAULT NULL,
  p_subjects     text[] DEFAULT NULL,
  p_difficulties text[] DEFAULT NULL,
  p_count        integer DEFAULT 10
)
RETURNS SETOF public.questions
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH owned AS (
    SELECT public.my_active_modules() AS mods
  ),
  candidates AS (
    SELECT q, (q.module = ANY (o.mods)) AS is_owned, random() AS r
    FROM public.questions q, owned o
    WHERE (p_modules      IS NULL OR cardinality(p_modules)      = 0 OR q.module     = ANY (p_modules))
      AND (p_subjects     IS NULL OR cardinality(p_subjects)     = 0 OR q.subject    = ANY (p_subjects))
      AND (p_difficulties IS NULL OR cardinality(p_difficulties) = 0 OR q.difficulty = ANY (p_difficulties))
  ),
  ranked AS (
    SELECT c.*, row_number() OVER (PARTITION BY (c.q).subject, c.is_owned ORDER BY c.r) AS rn
    FROM candidates c
  )
  SELECT (ranked.q).*
  FROM ranked
  WHERE ranked.is_owned OR ranked.rn <= 5
  ORDER BY ranked.r
  LIMIT GREATEST(1, LEAST(COALESCE(p_count, 10), 200));
$$;

-- ── 5. Dashboard stats for the current user ─────────────────────────────────
CREATE OR REPLACE FUNCTION public.my_stats(tz text DEFAULT 'Asia/Karachi')
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH a AS (
    SELECT qa.question_id, qa.is_correct, qa.created_at, q.subject
    FROM public.question_attempts qa
    LEFT JOIN public.questions q ON q.id = qa.question_id
    WHERE qa.user_id = auth.uid()
  )
  SELECT jsonb_build_object(
    'total',            (SELECT count(*) FROM a),
    'correct',          (SELECT count(*) FROM a WHERE is_correct),
    'unique_attempted', (SELECT count(DISTINCT question_id) FROM a),
    'by_subject', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'subject', subject,
               'total', total,
               'correct', correct,
               'unique_attempted', uniq))
      FROM (
        SELECT subject, count(*) AS total, count(*) FILTER (WHERE is_correct) AS correct,
               count(DISTINCT question_id) AS uniq
        FROM a WHERE subject IS NOT NULL
        GROUP BY subject
      ) s
    ), '[]'::jsonb),
    -- distinct local dates with activity (newest first, last ~400 days) for the streak
    'active_days', COALESCE((
      SELECT jsonb_agg(d ORDER BY d DESC)
      FROM (
        SELECT DISTINCT (created_at AT TIME ZONE COALESCE(tz, 'Asia/Karachi'))::date AS d
        FROM a
        WHERE created_at > now() - interval '400 days'
      ) days
    ), '[]'::jsonb)
  );
$$;

-- ── 6. Questions behind the user's saved flashcards ─────────────────────────
CREATE OR REPLACE FUNCTION public.my_flashcard_questions()
RETURNS SETOF public.questions
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.*
  FROM public.questions q
  WHERE q.id IN (SELECT f.question_id FROM public.flashcards f WHERE f.user_id = auth.uid());
$$;

-- ── 7. Who may call what ────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION public.my_active_modules()                               FROM public;
REVOKE ALL ON FUNCTION public.question_catalog()                                FROM public;
REVOKE ALL ON FUNCTION public.pick_practice_questions(text[], text[], text[], integer) FROM public;
REVOKE ALL ON FUNCTION public.my_stats(text)                                    FROM public;
REVOKE ALL ON FUNCTION public.my_flashcard_questions()                          FROM public;

-- Supabase grants new functions to anon by default; user-only ones shouldn't be.
REVOKE EXECUTE ON FUNCTION public.my_stats(text)           FROM anon;
REVOKE EXECUTE ON FUNCTION public.my_flashcard_questions() FROM anon;
REVOKE EXECUTE ON FUNCTION public.my_active_modules()      FROM anon;

GRANT EXECUTE ON FUNCTION public.question_catalog()                                TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pick_practice_questions(text[], text[], text[], integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_stats(text)                                    TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_flashcard_questions()                          TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_active_modules()                               TO authenticated;

COMMIT;

-- Checks after running:
--   SELECT count(*) FROM public.question_catalog();                 -- > 0
--   SELECT count(*) FROM public.pick_practice_questions(NULL, NULL, NULL, 10);  -- 10
