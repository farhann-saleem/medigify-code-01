-- ============================================================================
-- 009: MCQ changes go live once a day (5:00 AM Pakistan time) + offline sync
-- ----------------------------------------------------------------------------
-- Editors keep writing to public.questions (history and undo unchanged).
-- Students now read public.questions_live, a published copy that
-- publish_question_changes() refreshes every day at 00:00 UTC = 05:00 PKT.
--
--   questions_live            what students see; published_at per row
--   bank_meta                 one row: when the bank was last published
--   publish_question_changes() copies changed/new/deleted MCQs to the live copy
--   bank_version()            cheap "has anything changed?" check for phones
--   my_bank(p_since)          the MCQs this user may keep offline (all of their
--                             owned modules + 5 per subject elsewhere), or only
--                             what changed since p_since
--
-- Student functions (catalog, practice, flashcards, test review, stats) now
-- read questions_live. Their arguments don't change, so the current website
-- keeps working when this runs; they return one extra column (published_at).
--
-- Publish by hand (e.g. an urgent fix):  SELECT public.publish_question_changes();
-- Safe to re-run. Staging first, then production.
-- ============================================================================

BEGIN;

-- ── 1. Published copy ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.questions_live (
  id                text PRIMARY KEY,
  qno               bigint,
  statement         text NOT NULL,
  options           jsonb NOT NULL,
  correct_option    text NOT NULL,
  explanation       jsonb NOT NULL,
  subject           text NOT NULL,
  topic             text,
  sub_topic         text,
  alternate_subject text,
  tags              text[],
  year              integer,
  academic_year     integer,
  block             text,
  module            text NOT NULL,
  difficulty        text NOT NULL,
  review_flag       text,
  source            text,
  created_at        timestamptz,
  updated_at        timestamptz,
  deleted_at        timestamptz,
  published_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_questions_live_module    ON public.questions_live (module, subject) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_questions_live_published ON public.questions_live (published_at);

ALTER TABLE public.questions_live ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.questions_live FROM public, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.bank_meta (
  id           integer PRIMARY KEY CHECK (id = 1),
  published_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.bank_meta (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.bank_meta ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.bank_meta FROM public, anon, authenticated;

-- ── 2. Publish ──────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.publish_question_changes()
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now     timestamptz := now();
  v_changed integer;
  v_gone    integer;
BEGIN
  -- New or edited (incl. soft delete / restore: they bump updated_at).
  INSERT INTO public.questions_live AS l (
    id, qno, statement, options, correct_option, explanation, subject, topic, sub_topic,
    alternate_subject, tags, year, academic_year, block, module, difficulty, review_flag,
    source, created_at, updated_at, deleted_at, published_at
  )
  SELECT q.id, q.qno, q.statement, q.options, q.correct_option, q.explanation, q.subject, q.topic, q.sub_topic,
         q.alternate_subject, q.tags, q.year, q.academic_year, q.block, q.module, q.difficulty, q.review_flag,
         q.source, q.created_at, q.updated_at, q.deleted_at, v_now
  FROM public.questions q
  WHERE NOT EXISTS (
    SELECT 1 FROM public.questions_live x
    WHERE x.id = q.id AND x.updated_at IS NOT DISTINCT FROM q.updated_at
  )
  ON CONFLICT (id) DO UPDATE SET
    qno = EXCLUDED.qno, statement = EXCLUDED.statement, options = EXCLUDED.options,
    correct_option = EXCLUDED.correct_option, explanation = EXCLUDED.explanation,
    subject = EXCLUDED.subject, topic = EXCLUDED.topic, sub_topic = EXCLUDED.sub_topic,
    alternate_subject = EXCLUDED.alternate_subject, tags = EXCLUDED.tags, year = EXCLUDED.year,
    academic_year = EXCLUDED.academic_year, block = EXCLUDED.block, module = EXCLUDED.module,
    difficulty = EXCLUDED.difficulty, review_flag = EXCLUDED.review_flag, source = EXCLUDED.source,
    created_at = EXCLUDED.created_at, updated_at = EXCLUDED.updated_at,
    deleted_at = EXCLUDED.deleted_at, published_at = v_now;
  GET DIAGNOSTICS v_changed = ROW_COUNT;

  -- Rows removed from questions outright (not via the editor): hide them too.
  UPDATE public.questions_live l
     SET deleted_at = v_now, published_at = v_now
   WHERE l.deleted_at IS NULL
     AND NOT EXISTS (SELECT 1 FROM public.questions q WHERE q.id = l.id);
  GET DIAGNOSTICS v_gone = ROW_COUNT;

  IF v_changed + v_gone > 0 THEN
    UPDATE public.bank_meta SET published_at = v_now WHERE id = 1;
  END IF;
  RETURN v_changed + v_gone;
END $$;

-- ── 3. Student functions read the published copy ───────────────────────────
DROP FUNCTION IF EXISTS public.question_catalog();
CREATE FUNCTION public.question_catalog()
RETURNS TABLE (block text, module text, subject text, topic text, difficulty text, academic_year integer, n integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.block, q.module, q.subject, q.topic, q.difficulty, q.academic_year, count(*)::integer
  FROM public.questions_live q
  WHERE q.deleted_at IS NULL
  GROUP BY 1, 2, 3, 4, 5, 6
  ORDER BY 2, 3, 4, 5;
$$;

DROP FUNCTION IF EXISTS public.pick_practice_questions(text[], text[], text[], integer, text[]);
-- Owned (non-expired) modules: unlimited. Everything else: 5 per subject.
CREATE FUNCTION public.pick_practice_questions(
  p_modules      text[] DEFAULT NULL,
  p_subjects     text[] DEFAULT NULL,
  p_difficulties text[] DEFAULT NULL,
  p_count        integer DEFAULT 10,
  p_topics       text[] DEFAULT NULL
)
RETURNS SETOF public.questions_live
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
    FROM public.questions_live q, owned o
    WHERE q.deleted_at IS NULL
      AND (p_modules      IS NULL OR cardinality(p_modules)      = 0 OR q.module     = ANY (p_modules))
      AND (p_subjects     IS NULL OR cardinality(p_subjects)     = 0 OR q.subject    = ANY (p_subjects))
      AND (p_topics       IS NULL OR cardinality(p_topics)       = 0 OR q.topic      = ANY (p_topics))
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

-- Saved cards and test reviews still open an MCQ that was deleted later.
DROP FUNCTION IF EXISTS public.my_flashcard_questions();
CREATE FUNCTION public.my_flashcard_questions()
RETURNS SETOF public.questions_live
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.*
  FROM public.questions_live q
  WHERE q.id IN (SELECT f.question_id FROM public.flashcards f WHERE f.user_id = auth.uid());
$$;

DROP FUNCTION IF EXISTS public.my_test_questions(uuid);
CREATE FUNCTION public.my_test_questions(p_test_id uuid)
RETURNS SETOF public.questions_live
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.*
  FROM public.test_results t
  CROSS JOIN LATERAL jsonb_array_elements(t.answers) a
  JOIN public.questions_live q ON q.id = a->>'question_id'
  WHERE t.id = p_test_id
    AND t.user_id = auth.uid();
$$;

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
    LEFT JOIN public.questions_live q ON q.id = qa.question_id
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

-- ── 4. Offline sync for phones ──────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.bank_version()
RETURNS timestamptz
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT published_at FROM public.bank_meta WHERE id = 1;
$$;

-- p_since NULL: everything this user may keep offline.
-- p_since set:  owned-module rows published after it (removed = ids deleted
--               since), plus the whole free sample again (small, ~200 rows).
-- The phone replaces its free sample each time and patches owned modules.
CREATE OR REPLACE FUNCTION public.my_bank(p_since timestamptz DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH owned AS (
    SELECT public.my_active_modules() AS mods
  ),
  free_sample AS (
    SELECT s.*
    FROM (
      SELECT q.*, row_number() OVER (PARTITION BY q.module, q.subject ORDER BY q.qno) AS rn
      FROM public.questions_live q, owned o
      WHERE q.deleted_at IS NULL AND NOT (q.module = ANY (o.mods))
    ) s
    WHERE s.rn <= 5
  ),
  owned_rows AS (
    SELECT q.*
    FROM public.questions_live q, owned o
    WHERE q.module = ANY (o.mods)
      AND q.deleted_at IS NULL
      AND (p_since IS NULL OR q.published_at > p_since)
  )
  SELECT jsonb_build_object(
    'version', (SELECT published_at FROM public.bank_meta WHERE id = 1),
    'owned',   to_jsonb((SELECT mods FROM owned)),
    'full',    p_since IS NULL,
    'owned_rows', COALESCE((SELECT jsonb_agg(to_jsonb(r) - 'rn' - 'review_flag' - 'source') FROM owned_rows r), '[]'::jsonb),
    'free_rows',  COALESCE((SELECT jsonb_agg(to_jsonb(r) - 'rn' - 'review_flag' - 'source') FROM free_sample r), '[]'::jsonb),
    'removed', CASE WHEN p_since IS NULL THEN '[]'::jsonb ELSE COALESCE((
      SELECT jsonb_agg(q.id)
      FROM public.questions_live q, owned o
      WHERE q.module = ANY (o.mods) AND q.deleted_at IS NOT NULL AND q.published_at > p_since
    ), '[]'::jsonb) END
  );
$$;

-- ── 5. Who may call what ────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION public.publish_question_changes() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.question_catalog() FROM public;
REVOKE ALL ON FUNCTION public.pick_practice_questions(text[], text[], text[], integer, text[]) FROM public, anon;
REVOKE ALL ON FUNCTION public.my_flashcard_questions() FROM public, anon;
REVOKE ALL ON FUNCTION public.my_test_questions(uuid) FROM public, anon;
REVOKE ALL ON FUNCTION public.bank_version() FROM public, anon;
REVOKE ALL ON FUNCTION public.my_bank(timestamptz) FROM public, anon;

GRANT EXECUTE ON FUNCTION public.question_catalog() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pick_practice_questions(text[], text[], text[], integer, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_flashcard_questions() TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_test_questions(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bank_version() TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_bank(timestamptz) TO authenticated;

-- ── 6. First publish: the live copy starts as today's bank ─────────────────
SELECT public.publish_question_changes();

COMMIT;

-- ── 7. Daily job: 00:00 UTC = 05:00 Pakistan time ──────────────────────────
-- Outside the transaction: needs the pg_cron extension (Supabase has it; if
-- this part errors, turn on pg_cron under Database > Extensions and re-run
-- just this block).
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'publish-mcqs';
SELECT cron.schedule('publish-mcqs', '0 0 * * *', 'SELECT public.publish_question_changes()');

-- Checks:
--   SELECT count(*) FROM public.questions_live WHERE deleted_at IS NULL;  -- same as live MCQs
--   SELECT * FROM cron.job WHERE jobname = 'publish-mcqs';                 -- schedule 0 0 * * *
--   SELECT published_at FROM public.bank_meta;                             -- last publish
