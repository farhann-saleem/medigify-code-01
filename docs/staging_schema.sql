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
