-- ============================================================================
-- Medigify: full setup for a FRESH production Supabase project
-- ----------------------------------------------------------------------------
-- One file = the staging setup, in order:
--   1. staging_schema.sql      tables, RLS, new-user trigger
--   2. 002_lock_questions.sql  questions locked, catalog + practice functions
--   3. 003_cards_and_tests.sql Cards source, test results
--   4. 004_notifications.sql   bell notifications
--   5. 005_onboarding_details.sql welcome form, practice needs login
--
-- Paste the whole file into the NEW project's SQL Editor and click Run, once.
-- Only for an empty project. Generated from the files above; edit those, not this.
-- ============================================================================



-- >>>>>>>>>> docs/staging_schema.sql

-- ============================================================================
-- Medigify — full schema for a FRESH Supabase project (staging)
-- ----------------------------------------------------------------------------
-- Rebuilt from: production table structure (REST API spec, 2026-11-27),
-- docs/supabase_schema.md, docs/questions_table.sql, and how app code writes data.
--
-- Run ONCE in the staging project's SQL Editor. Safe to re-run (idempotent).
-- DO NOT run on production.
-- ============================================================================

BEGIN;

-- ── 1. profiles ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id                uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name        text,
  last_name         text,
  username          text UNIQUE,
  examining_body_id text,
  college_id        text,
  academic_year     integer,
  phone             text,
  plan              text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'premium')),
  plan_expires_at   timestamptz,
  plan_updated_at   timestamptz,
  swich_order_id    text,
  purchased_modules text[],
  modules_expiry    jsonb,
  created_at        timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_unique
  ON public.profiles (lower(username));

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile"   ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Users may edit only safe fields; plan / modules / expiry are server-only.
REVOKE ALL PRIVILEGES ON TABLE public.profiles FROM public, anon, authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (first_name, last_name, academic_year) ON TABLE public.profiles TO authenticated;

-- Copy signup metadata into profiles (signup sends phone in metadata too).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles
    (id, first_name, last_name, username, examining_body_id, college_id, academic_year, phone, plan)
  VALUES (
    new.id,
    new.raw_user_meta_data->>'first_name',
    new.raw_user_meta_data->>'last_name',
    new.raw_user_meta_data->>'username',
    new.raw_user_meta_data->>'examining_body_id',
    new.raw_user_meta_data->>'college_id',
    NULLIF(new.raw_user_meta_data->>'academic_year', '')::integer,
    new.raw_user_meta_data->>'phone',
    'free'
  );
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ── 2. questions ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.questions (
  id             text PRIMARY KEY,
  statement      text NOT NULL,
  options        jsonb NOT NULL,
  correct_option text NOT NULL CHECK (correct_option IN ('a','b','c','d','e')),
  explanation    jsonb NOT NULL,
  subject        text NOT NULL,
  topic          text,
  tags           text[],
  year           integer,
  academic_year  integer DEFAULT 1,
  difficulty     text NOT NULL DEFAULT 'easy' CHECK (difficulty IN ('easy','moderate','hard')),
  module         text NOT NULL DEFAULT '',
  created_at     timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

-- Mirrors production for now (public read). Will be locked per-module later.
DROP POLICY IF EXISTS "Questions are publicly readable" ON public.questions;
CREATE POLICY "Questions are publicly readable"
  ON public.questions FOR SELECT
  USING (true);

CREATE INDEX IF NOT EXISTS idx_questions_subject       ON public.questions(subject);
CREATE INDEX IF NOT EXISTS idx_questions_academic_year ON public.questions(academic_year);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty    ON public.questions(difficulty);
CREATE INDEX IF NOT EXISTS idx_questions_module        ON public.questions(module);

-- ── 3. question_attempts ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.question_attempts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id        text NOT NULL,
  selected_option    text NOT NULL,
  is_correct         boolean NOT NULL,
  time_spent_seconds integer,
  mode               text DEFAULT 'practice',
  created_at         timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.question_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert own attempts" ON public.question_attempts;
DROP POLICY IF EXISTS "Users can read own attempts"   ON public.question_attempts;

CREATE POLICY "Users can insert own attempts"
  ON public.question_attempts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can read own attempts"
  ON public.question_attempts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_attempts_user_id    ON public.question_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_attempts_created_at ON public.question_attempts(user_id, created_at DESC);

-- ── 4. flashcards ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.flashcards (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id      text NOT NULL,
  subject          text NOT NULL,
  topic            text,
  easiness_factor  double precision DEFAULT 2.5,
  interval_days    integer DEFAULT 0,
  repetitions      integer DEFAULT 0,
  next_review_date date DEFAULT CURRENT_DATE,
  last_reviewed_at timestamptz,
  created_at       timestamptz NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own flashcards"   ON public.flashcards;
DROP POLICY IF EXISTS "Users can insert own flashcards" ON public.flashcards;
DROP POLICY IF EXISTS "Users can update own flashcards" ON public.flashcards;
DROP POLICY IF EXISTS "Users can delete own flashcards" ON public.flashcards;

CREATE POLICY "Users can read own flashcards"
  ON public.flashcards FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own flashcards"
  ON public.flashcards FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own flashcards"
  ON public.flashcards FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own flashcards"
  ON public.flashcards FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE UNIQUE INDEX IF NOT EXISTS flashcards_user_question_unique
  ON public.flashcards(user_id, question_id);

-- ── 5. purchases (server-only: written by API routes with the secret key) ──
CREATE TABLE IF NOT EXISTS public.purchases (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  customer_transaction_id text NOT NULL,
  modules                 text[] NOT NULL,
  promo_code              text,
  price_per_module        integer NOT NULL,
  total_amount            integer NOT NULL,
  applied_discount        text NOT NULL DEFAULT 'base',
  status                  text NOT NULL DEFAULT 'pending',
  swich_order_id          text,
  created_at              timestamptz DEFAULT now(),
  completed_at            timestamptz
);

-- RLS on with no policies = browser can't touch it; server (secret key) bypasses RLS.
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_purchases_user_status ON public.purchases(user_id, status);
CREATE INDEX IF NOT EXISTS idx_purchases_txn         ON public.purchases(customer_transaction_id);

COMMIT;

-- Quick check after running (should list 5 tables):
-- SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1;


-- >>>>>>>>>> docs/migrations/002_lock_questions.sql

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


-- >>>>>>>>>> docs/migrations/003_cards_and_tests.sql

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


-- >>>>>>>>>> docs/migrations/004_notifications.sql

-- ============================================================================
-- 004 — Notifications (the bell in the top bar)
-- ----------------------------------------------------------------------------
-- notifications       one row per message. user_id NULL = everyone (broadcast),
--                     user_id set = only that student.
-- notification_seen   when each student last opened the bell. Anything newer
--                     than that is "unread" (badge count).
--
-- The team sends a notification by inserting a row (Supabase table editor, or
-- `node scripts/notify.mjs "Title" "Message" [/link]`). Students can only READ.
--
-- Run on STAGING. Safe to re-run.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title      text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body       text CHECK (char_length(body) <= 600),
  link       text,                     -- optional in-app path, e.g. /test
  kind       text NOT NULL DEFAULT 'update' CHECK (kind IN ('update', 'content', 'tip', 'account')),
  user_id    uuid REFERENCES auth.users(id) ON DELETE CASCADE,  -- NULL = everyone
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_created ON public.notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user    ON public.notifications(user_id, created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read broadcast and own notifications" ON public.notifications;
CREATE POLICY "Read broadcast and own notifications"
  ON public.notifications FOR SELECT TO authenticated
  USING (user_id IS NULL OR user_id = auth.uid());

REVOKE ALL ON TABLE public.notifications FROM anon, authenticated;
GRANT SELECT ON TABLE public.notifications TO authenticated;
-- (inserts come from the dashboard / service key only)

CREATE TABLE IF NOT EXISTS public.notification_seen (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  seen_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_seen ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Own seen state" ON public.notification_seen;
CREATE POLICY "Own seen state"
  ON public.notification_seen FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

REVOKE ALL ON TABLE public.notification_seen FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.notification_seen TO authenticated;

-- First message so the bell isn't empty on day one.
INSERT INTO public.notifications (title, body, link, kind)
SELECT 'Welcome to the new Medigify',
       'Fresh design, flip-and-swipe flashcards, timed tests with saved results, and a subject wheel on Home. Tap here to start.',
       '/dashboard',
       'update'
WHERE NOT EXISTS (SELECT 1 FROM public.notifications WHERE title = 'Welcome to the new Medigify');

COMMIT;


-- >>>>>>>>>> docs/migrations/005_onboarding_details.sql

-- 005_onboarding_details.sql
-- Google-only sign-in: after the first login the user sees a short
-- "welcome" form. Everything is optional (name, exam body, college, year);
-- blank fields are left as they were. The form no longer asks for a phone
-- number; p_phone stays in the signature and is validated only if sent.
--
-- Users can't UPDATE phone / exam body / college directly (column grants in
-- staging_schema.sql), so the form saves through this checked RPC instead.
-- It validates the input server-side and only ever touches the caller's row.
--
-- Also: questions now need a login (guests can't fetch practice MCQs), and
-- existing users who already filled in their details skip the welcome form.
--
-- Run on STAGING first (Supabase -> SQL editor). Safe to run twice.

CREATE OR REPLACE FUNCTION public.save_my_details(
  p_first_name text,
  p_last_name  text,
  p_phone      text,
  p_exam_body  text,
  p_college    text,
  p_year       integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_phone text := nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'), '');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;

  -- Phone is optional. If sent: accept 03XXXXXXXXX, 923XXXXXXXXX or
  -- +923XXXXXXXXX and store as 03XXXXXXXXX.
  IF v_phone IS NOT NULL THEN
    IF v_phone ~ '^\+?923[0-9]{9}$' THEN
      v_phone := '0' || right(v_phone, 10);
    END IF;
    IF v_phone !~ '^03[0-9]{9}$' THEN
      RAISE EXCEPTION 'invalid phone';
    END IF;
  END IF;

  IF length(coalesce(p_first_name, '')) > 60 OR length(coalesce(p_last_name, '')) > 60
     OR length(coalesce(p_exam_body, '')) > 120 OR length(coalesce(p_college, '')) > 160 THEN
    RAISE EXCEPTION 'too long';
  END IF;
  IF p_year IS NOT NULL AND p_year NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'invalid year';
  END IF;

  UPDATE public.profiles
     SET phone             = coalesce(v_phone, phone),
         -- Optional fields: blank / NULL keeps what's already there.
         first_name        = coalesce(nullif(trim(coalesce(p_first_name, '')), ''), first_name),
         last_name         = coalesce(nullif(trim(coalesce(p_last_name, '')), ''), last_name),
         examining_body_id = coalesce(nullif(trim(coalesce(p_exam_body, '')), ''), examining_body_id),
         college_id        = coalesce(nullif(trim(coalesce(p_college, '')), ''), college_id),
         academic_year     = coalesce(p_year, academic_year)
   WHERE id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'profile not found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_my_details(text, text, text, text, text, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_my_details(text, text, text, text, text, integer) TO authenticated;

-- Practice questions need a login now (the site asks guests to sign in first).
REVOKE EXECUTE ON FUNCTION public.pick_practice_questions(text[], text[], text[], integer) FROM public, anon;
GRANT  EXECUTE ON FUNCTION public.pick_practice_questions(text[], text[], text[], integer) TO authenticated;

-- Existing users who already filled in their details (the old signup asked
-- for phone, exam body and college) don't need the welcome form.
UPDATE auth.users u
   SET raw_user_meta_data = coalesce(u.raw_user_meta_data, '{}'::jsonb) || '{"onboarded": true}'::jsonb
  FROM public.profiles p
 WHERE p.id = u.id
   AND (p.phone IS NOT NULL OR p.examining_body_id IS NOT NULL OR p.college_id IS NOT NULL);


-- >>>>>>>>>> docs/migrations/006_google_profile_names.sql

-- 006_google_profile_names.sql
-- New-user trigger that also understands Google sign-ups.
-- Google puts the name in raw_user_meta_data as full_name / name (and
-- given_name / family_name), not first_name / last_name like the old signup.
-- This copies whichever is there into profiles. Everything else stays as before.
--
-- Safe to run more than once. Run on staging and production.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m          jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_full     text  := nullif(trim(coalesce(m->>'full_name', m->>'name', '')), '');
  v_first    text  := coalesce(nullif(m->>'first_name', ''), nullif(m->>'given_name', ''), split_part(v_full, ' ', 1));
  v_last     text  := coalesce(nullif(m->>'last_name', ''), nullif(m->>'family_name', ''),
                               nullif(trim(substr(v_full, length(split_part(v_full, ' ', 1)) + 1)), ''));
BEGIN
  INSERT INTO public.profiles
    (id, first_name, last_name, username, examining_body_id, college_id, academic_year, phone, plan)
  VALUES (
    new.id,
    nullif(v_first, ''),
    v_last,
    nullif(m->>'username', ''),
    nullif(m->>'examining_body_id', ''),
    nullif(m->>'college_id', ''),
    NULLIF(m->>'academic_year', '')::integer,
    nullif(m->>'phone', ''),
    'free'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
