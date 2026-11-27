import Link from 'next/link';
import Wordmark from '@/components/brand/Wordmark';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { HeroDeck } from '@/components/landing/Landing';

/**
 * Shared shell for login + welcome.
 * Phone / PWA: full-screen form, logo on top, no marketing header or footer.
 * Desktop: form on the left, a live Medigify card deck on the right.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex min-h-dvh flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-[calc(env(safe-area-inset-top)+14px)] sm:px-8">
        <header className="flex items-center justify-between">
          <Link href="/?landing" aria-label="Medigify home" className="rounded-md py-1">
            <Wordmark className="text-[22px]" />
          </Link>
          <ThemeToggle compact />
        </header>

        <main id="main-content" className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>

        <footer className="text-center text-xs leading-relaxed text-text-secondary">
          By continuing you agree to our{' '}
          <Link href="/terms" className="underline underline-offset-2 hover:text-text-primary">
            Terms
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-text-primary">
            Privacy Policy
          </Link>
          .
        </footer>
      </div>

      <aside aria-hidden className="relative hidden overflow-hidden border-l border-border bg-bg-surface md:flex md:flex-col md:justify-center md:px-10">
        <p className="label-mono text-center">10,000+ MCQs · Past papers · Flashcards</p>
        <div className="mt-6">
          <HeroDeck />
        </div>
        <p className="display mx-auto mt-6 max-w-sm text-center text-[28px] leading-[1.1] text-text-primary [text-wrap:balance]">
          One question at a time.
        </p>
      </aside>
    </div>
  );
}
