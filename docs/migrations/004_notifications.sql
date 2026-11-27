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
