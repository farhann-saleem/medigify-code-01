'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Zap } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { APP_NAV, isActive } from './appNav';

// Staging database ref (public, not a secret) — shows a STAGING tag so testers never confuse it with live.
const IS_STAGING = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').includes('alkwdqwyggcfwbfixhcq');

export default function AppTopBar() {
  const pathname = usePathname();
  const { user, firstName, isPro, isPremium } = useUser();
  const initial = (firstName || user?.email || '').charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg-primary pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Link href="/dashboard" className="font-heading text-xl font-bold tracking-tight text-text-primary">
            Medi<span className="gradient-text">gify</span>
          </Link>
          {IS_STAGING && (
            <span className="rounded bg-warning/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-warning">
              Staging
            </span>
          )}
        </div>

        {/* Desktop: tabs live in the top bar (bottom bar is phone-only) */}
        <nav aria-label="App navigation" className="hidden md:flex items-center gap-1">
          {APP_NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-accent/10 text-accent'
                    : 'text-text-secondary hover:bg-bg-surface-hover hover:text-text-primary'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {isPro ? (
            <span className="flex items-center gap-1 rounded-full gradient-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white">
              <Zap className="h-3 w-3" /> {isPremium ? 'Premium' : 'Pro'}
            </span>
          ) : (
            <Link
              href="/pricing"
              className="flex items-center gap-1 rounded-full border border-accent/30 px-2.5 py-1 text-xs font-semibold text-accent"
            >
              <Zap className="h-3 w-3" /> Upgrade
            </Link>
          )}
          <Link
            href="/profile"
            aria-label="Profile"
            className="hidden md:flex h-8 w-8 items-center justify-center rounded-full border border-accent/30 bg-accent/20 text-sm font-bold text-accent"
          >
            {initial || '?'}
          </Link>
        </div>
      </div>
    </header>
  );
}
