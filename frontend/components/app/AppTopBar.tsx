'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useUser } from '@/hooks/useUser';
import { APP_NAV, isActive } from './appNav';
import Wordmark from '@/components/brand/Wordmark';
import ThemeToggle from '@/components/ui/ThemeToggle';
import NotificationBell from './NotificationBell';

// Staging database ref (public, not a secret) — shows a STAGING tag so testers never confuse it with live.
const IS_STAGING = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').includes('alkwdqwyggcfwbfixhcq');

export default function AppTopBar() {
  const pathname = usePathname();
  const { user, firstName, isPro, isPremium, isLoading } = useUser();
  const initial = (firstName || user?.email || '').charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg-primary pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" aria-label="Medigify home">
            <Wordmark className="text-[22px]" />
          </Link>
          {IS_STAGING && <span className="label-mono rounded border border-warning/50 px-1.5 py-0.5 !text-warning">Staging</span>}
        </div>

        {/* Desktop: tabs live in the top bar (bottom bar is phone-only) */}
        <nav aria-label="App navigation" className="hidden md:flex h-full items-stretch gap-6">
          {APP_NAV.map(({ href, label }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center border-b-2 text-sm font-medium transition-colors ${
                  active ? 'border-text-primary text-text-primary' : 'border-transparent text-text-secondary hover:text-text-primary'
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          {user && <NotificationBell />}
          {isLoading ? null : isPro ? (
            <span className="label-mono rounded-full border border-border px-2.5 py-1 !text-text-primary">
              {isPremium ? 'Premium' : 'Pro'}
            </span>
          ) : (
            <Link href="/pricing" className="label-mono rounded-full btn-solid px-3 py-1.5 !text-on-accent">
              Upgrade
            </Link>
          )}
          <Link
            href="/profile"
            aria-label="Profile"
            className="hidden md:flex h-8 w-8 items-center justify-center rounded-full border border-border text-sm font-semibold text-text-primary"
          >
            {initial || '·'}
          </Link>
        </div>
      </div>
    </header>
  );
}
