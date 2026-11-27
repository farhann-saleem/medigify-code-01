-- 005_onboarding_details.sql
-- Google-only sign-in: after the first Google login the user fills a short
-- "welcome" form (name, phone, exam body, college, year).
--
-- Users can't UPDATE phone / exam body / college directly (column grants in
-- staging_schema.sql), so the form saves through this checked RPC instead.
-- It validates the input server-side and only ever touches the caller's row.
--
-- Run on STAGING first (Supabase → SQL editor). Safe to run twice.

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
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;

  -- Accept 03XXXXXXXXX, 923XXXXXXXXX or +923XXXXXXXXX; store as 03XXXXXXXXX.
  IF v_phone ~ '^\+?923[0-9]{9}$' THEN
    v_phone := '0' || right(v_phone, 10);
  END IF;
  IF v_phone !~ '^03[0-9]{9}$' THEN
    RAISE EXCEPTION 'invalid phone';
  END IF;

  IF length(trim(coalesce(p_first_name, ''))) = 0 OR length(p_first_name) > 60 OR length(coalesce(p_last_name, '')) > 60 THEN
    RAISE EXCEPTION 'invalid name';
  END IF;
  IF length(trim(coalesce(p_exam_body, ''))) = 0 OR length(p_exam_body) > 120 THEN
    RAISE EXCEPTION 'invalid exam body';
  END IF;
  IF length(trim(coalesce(p_college, ''))) = 0 OR length(p_college) > 160 THEN
    RAISE EXCEPTION 'invalid college';
  END IF;
  IF p_year IS NULL OR p_year NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'invalid year';
  END IF;

  UPDATE public.profiles
     SET first_name        = trim(p_first_name),
         last_name         = nullif(trim(coalesce(p_last_name, '')), ''),
         phone             = v_phone,
         examining_body_id = trim(p_exam_body),
         college_id        = trim(p_college),
         academic_year     = p_year
   WHERE id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'profile not found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_my_details(text, text, text, text, text, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_my_details(text, text, text, text, text, integer) TO authenticated;
