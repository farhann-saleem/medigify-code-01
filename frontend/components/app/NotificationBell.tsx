'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, X } from 'lucide-react';
import { timeAgo, useNotifications, type AppNotification } from '@/hooks/useNotifications';

const KIND_LABEL: Record<AppNotification['kind'], string> = {
  update: 'Update',
  content: 'New content',
  tip: 'Tip',
  account: 'Account',
};

/** Bell in the top bar: unread badge, tap to open the list (marks all read). */
export default function NotificationBell() {
  const router = useRouter();
  const { items, unread, isUnread, markAllSeen, loaded } = useNotifications();
  const [open, setOpen] = useState(false);
  // Which items were unread at the moment the panel opened (kept highlighted while open).
  const [freshIds, setFreshIds] = useState<Set<string>>(() => new Set());
  const panelRef = useRef<HTMLDivElement>(null);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setFreshIds(new Set(items.filter(isUnread).map((n) => n.id)));
    setOpen(true);
    if (unread > 0) void markAllSeen();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border hover:bg-bg-surface-hover"
      >
        <Bell className="h-[18px] w-[18px] text-text-primary" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold tabular-nums text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-[calc(env(safe-area-inset-top)+3.75rem)] z-50 max-h-[72vh] overflow-hidden rounded-2xl border border-border bg-bg-primary shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] md:absolute md:inset-x-auto md:right-0 md:top-11 md:w-96"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="label-mono">Notifications</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close notifications"
              className="-mr-1 flex h-8 w-8 items-center justify-center rounded-full text-text-secondary hover:bg-bg-surface-hover"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <ul className="max-h-[calc(72vh-49px)] divide-y divide-border overflow-y-auto">
            {!loaded && <li className="px-4 py-6 text-center text-sm text-text-secondary">Loading…</li>}
            {loaded && items.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-text-secondary">You&apos;re all caught up.</li>
            )}
            {items.map((n) => {
              const fresh = freshIds.has(n.id);
              const body = (
                <>
                  <div className="flex items-center gap-2">
                    {fresh && <span aria-label="New" className="h-2 w-2 shrink-0 rounded-full bg-error" />}
                    <span className="label-mono">{KIND_LABEL[n.kind] ?? 'Update'}</span>
                    <span className="label-mono ml-auto opacity-70">{timeAgo(n.created_at)}</span>
                  </div>
                  <p className={`mt-1.5 text-[15px] leading-snug text-text-primary ${fresh ? 'font-semibold' : 'font-medium'}`}>{n.title}</p>
                  {n.body && <p className="mt-1 text-sm leading-relaxed text-text-secondary">{n.body}</p>}
                </>
              );
              return (
                <li key={n.id} className={fresh ? 'bg-accent-soft' : ''}>
                  {n.link ? (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        router.push(n.link!);
                      }}
                      className="block w-full px-4 py-3.5 text-left hover:bg-bg-surface-hover"
                    >
                      {body}
                    </button>
                  ) : (
                    <div className="px-4 py-3.5">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
