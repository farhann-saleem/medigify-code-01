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
