-- ============================================================================
-- 008: switch to the new 1st Year MCQ bank
-- ----------------------------------------------------------------------------
-- Order on each database:
--   1. migration 007
--   2. python3 scripts/import_mcqs.py --env <that project's env file>
--      (loads the 5,169 new MCQs, ids q00001...)
--   3. THIS file
--   4. deploy the matching website code
--
-- What it does:
--   * stops if the new MCQs are not loaded yet
--   * deletes the old MCQs (ids like anat0001) and the progress that points
--     at them: attempts, flashcards, test results
--   * moves the qno counter past the imported numbers, makes qno required
--   * renames module purchases to the new module names, so everyone keeps
--     exactly the modules they had, with the same expiry dates
--   * updates the question functions: soft-deleted MCQs are hidden, the
--     catalog adds block and topic, practice can filter by topic
--
-- Take a backup of profiles, purchases, question_attempts, flashcards and
-- test_results first. Runs as one transaction: any error rolls it all back.
-- ============================================================================

BEGIN;

-- ── 1. Guard: new bank must be loaded ──────────────────────────────────────
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.questions WHERE id ~ '^q[0-9]{5}$';
  IF n < 5000 THEN
    RAISE EXCEPTION 'Only % new MCQs found. Run scripts/import_mcqs.py first.', n;
  END IF;
END $$;

-- ── 2. Old MCQs and the progress tied to them ──────────────────────────────
DELETE FROM public.question_attempts
WHERE question_id !~ '^q[0-9]{5}$';

DELETE FROM public.flashcards
WHERE question_id !~ '^q[0-9]{5}$';

DELETE FROM public.test_results;  -- every saved test used old MCQs

DELETE FROM public.questions
WHERE id !~ '^q[0-9]{5}$';

-- The import set qno itself; move the counter past it so new MCQs added in
-- the editor continue from the highest number. Every MCQ has a number now.
SELECT setval(pg_get_serial_sequence('public.questions', 'qno'), (SELECT max(qno) FROM public.questions));
ALTER TABLE public.questions ALTER COLUMN qno SET NOT NULL;

-- ── 3. Module purchases → new names ────────────────────────────────────────
CREATE TEMP TABLE module_map (old_name text PRIMARY KEY, new_name text NOT NULL) ON COMMIT DROP;
INSERT INTO module_map VALUES
  ('Foundation Module',                  'Module 01: Foundation-I'),
  ('Hematopoietic and Lymphatic Module', 'Module 02: Hematopoietic & Lymphatic-I'),
  ('Musculoskeletal Module',             'Module 03: Musculoskeletal & Locomotion-I'),
  ('Cardiovascular Module',              'Module 04: Cardiovascular-I'),
  ('Respiratory Module',                 'Module 05: Respiratory-I');

UPDATE public.profiles p
SET purchased_modules = (
  SELECT array_agg(DISTINCT COALESCE(mm.new_name, m))
  FROM unnest(p.purchased_modules) AS m
  LEFT JOIN module_map mm ON mm.old_name = m
)
WHERE cardinality(p.purchased_modules) > 0;

UPDATE public.profiles p
SET modules_expiry = (
  SELECT jsonb_object_agg(COALESCE(mm.new_name, e.key), e.value)
  FROM jsonb_each(p.modules_expiry) AS e
  LEFT JOIN module_map mm ON mm.old_name = e.key
)
WHERE p.modules_expiry IS NOT NULL AND p.modules_expiry <> '{}'::jsonb;

UPDATE public.purchases pu
SET modules = (
  SELECT array_agg(COALESCE(mm.new_name, m))
  FROM unnest(pu.modules) AS m
  LEFT JOIN module_map mm ON mm.old_name = m
)
WHERE cardinality(pu.modules) > 0;

-- ── 4. Question functions ──────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.question_catalog();
CREATE FUNCTION public.question_catalog()
RETURNS TABLE (block text, module text, subject text, topic text, difficulty text, academic_year integer, n integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.block, q.module, q.subject, q.topic, q.difficulty, q.academic_year, count(*)::integer
  FROM public.questions q
  WHERE q.deleted_at IS NULL
  GROUP BY 1, 2, 3, 4, 5, 6
  ORDER BY 2, 3, 4, 5;
$$;

DROP FUNCTION IF EXISTS public.pick_practice_questions(text[], text[], text[], integer);
DROP FUNCTION IF EXISTS public.pick_practice_questions(text[], text[], text[], integer, text[]);
-- Owned (non-expired) modules: unlimited. Everything else: 5 per subject.
-- NULL / empty filter arrays mean "all".
CREATE FUNCTION public.pick_practice_questions(
  p_modules      text[] DEFAULT NULL,
  p_subjects     text[] DEFAULT NULL,
  p_difficulties text[] DEFAULT NULL,
  p_count        integer DEFAULT 10,
  p_topics       text[] DEFAULT NULL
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

-- Saved flashcards and test reviews still open a question that was soft
-- deleted later, so nobody loses a card they made.

REVOKE ALL ON FUNCTION public.question_catalog() FROM public;
REVOKE ALL ON FUNCTION public.pick_practice_questions(text[], text[], text[], integer, text[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.question_catalog() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pick_practice_questions(text[], text[], text[], integer, text[]) TO authenticated;

COMMIT;

-- Checks after running:
--   SELECT count(*) FROM public.questions;                                  -- 5169
--   SELECT DISTINCT unnest(purchased_modules) FROM public.profiles;         -- only 'Module 0N: ...' names
--   SELECT count(*) FROM public.profiles WHERE cardinality(purchased_modules) > 0;  -- same as before
