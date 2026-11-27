'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useUser } from '@/hooks/useUser';

export interface AppNotification {
  id: string;
  title: string;
  body: string | null;
  link: string | null;
  kind: 'update' | 'content' | 'tip' | 'account';
  created_at: string;
}

const REFRESH_AFTER_MS = 2 * 60 * 1000;

/**
 * Notifications for the bell. Unread = newer than the last time the user
 * opened the bell (stored per user in `notification_seen`).
 */
export function useNotifications() {
  const { user } = useUser();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const lastLoad = useRef(0);

  const load = useCallback(async () => {
    if (!user) return;
    const supabase = createClient();
    const [list, seen] = await Promise.all([
      supabase.from('notifications').select('id, title, body, link, kind, created_at').order('created_at', { ascending: false }).limit(30),
      supabase.from('notification_seen').select('seen_at').eq('user_id', user.id).maybeSingle(),
    ]);
    lastLoad.current = Date.now();
    if (!list.error) setItems((list.data ?? []) as AppNotification[]);
    setSeenAt((seen.data?.seen_at as string | undefined) ?? null);
    setLoaded(true);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void Promise.resolve().then(load);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLoad.current > REFRESH_AFTER_MS) void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user, load]);

  const isUnread = useCallback((n: AppNotification) => !seenAt || n.created_at > seenAt, [seenAt]);
  const unread = items.filter(isUnread).length;

  /** Mark everything up to now as read. */
  const markAllSeen = useCallback(async () => {
    if (!user) return;
    const now = new Date().toISOString();
    setSeenAt(now);
    await createClient().from('notification_seen').upsert({ user_id: user.id, seen_at: now });
  }, [user]);

  return { items, unread, isUnread, markAllSeen, refresh: load, loaded };
}

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
