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
