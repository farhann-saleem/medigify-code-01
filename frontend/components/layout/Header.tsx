'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { LoginButton } from '@/components/auth/LoginModal';
import ThemeToggle from '@/components/ui/ThemeToggle';
import Wordmark from '@/components/brand/Wordmark';
import { useUser } from '@/hooks/useUser';

// "?landing" keeps logged-in users on the landing page instead of bouncing to the app.
const LINKS = [
  { label: 'How it works', href: '/?landing#how-it-works' },
  { label: 'FAQ', href: '/faq' },
  { label: 'Pricing', href: '/pricing' },
];

export default function Header() {
  const { user, isLoading } = useUser();
  const loggedIn = !isLoading && !!user;
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`sticky top-0 z-50 bg-bg-primary pt-[env(safe-area-inset-top)] transition-colors ${scrolled || open ? 'border-b border-border' : 'border-b border-transparent'}`}>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href={loggedIn ? '/?landing' : '/'} aria-label="Medigify home" data-replay-intro onClick={() => setOpen(false)}>
          <Wordmark className="text-[22px]" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="text-sm font-medium text-text-secondary transition-colors hover:text-text-primary">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle compact />
          <div className="hidden items-center gap-2 md:flex">
            {loggedIn ? (
              <Link href="/dashboard" className="btn-solid rounded-full px-4 py-2 text-sm font-semibold">
                Open app
              </Link>
            ) : (
              <>
                <LoginButton className="rounded-full px-3 py-2 text-sm font-semibold text-text-primary hover:bg-bg-surface-hover">
                  Log in
                </LoginButton>
                <LoginButton className="btn-solid rounded-full px-4 py-2 text-sm font-semibold">
                  Start free
                </LoginButton>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border md:hidden"
          >
            {open ? <X className="h-[18px] w-[18px] text-text-primary" /> : <Menu className="h-[18px] w-[18px] text-text-primary" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-bg-primary md:hidden">
          <nav aria-label="Mobile" className="mx-auto max-w-6xl px-4 py-2">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="flex min-h-[52px] items-center border-b border-border text-[17px] font-medium text-text-primary last:border-0"
              >
                {l.label}
              </Link>
            ))}
            <div className="flex gap-2 py-4">
              {loggedIn ? (
                <Link href="/dashboard" onClick={() => setOpen(false)} className="btn-solid flex h-12 flex-1 items-center justify-center rounded-xl font-semibold">
                  Open app
                </Link>
              ) : (
                <>
                  <LoginButton onClick={() => setOpen(false)} className="flex h-12 flex-1 items-center justify-center rounded-xl border border-border font-semibold text-text-primary">
                    Log in
                  </LoginButton>
                  <LoginButton onClick={() => setOpen(false)} className="btn-solid flex h-12 flex-1 items-center justify-center rounded-xl font-semibold">
                    Start free
                  </LoginButton>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
