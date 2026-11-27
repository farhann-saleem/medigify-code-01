'use client';

import Link from 'next/link';
import { X } from 'lucide-react';
import Wordmark from '@/components/brand/Wordmark';
import DemoLoginPanel from '@/components/app/DemoLoginPanel';
import GoogleButton from './GoogleButton';

/**
 * The one login UI, used by the popup and by the /login page.
 * Google only; staging also offers its one-tap test accounts (folded away).
 */
export default function LoginCard({ next, onClose, asPage = false }: { next?: string; onClose?: () => void; asPage?: boolean }) {
  // The /login page needs an H1; inside the popup it's a dialog title (h2).
  const Title = asPage ? 'h1' : 'h2';
  return (
    <div className="relative w-full max-w-[420px] rounded-[28px] border border-border bg-bg-primary px-6 pb-6 pt-9 text-center shadow-[0_1px_2px_rgba(0,0,0,0.10),0_6px_16px_-4px_rgba(0,0,0,0.16),0_24px_48px_-16px_rgba(0,0,0,0.28)] sm:px-9">
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-text-secondary hover:bg-bg-surface-hover hover:text-text-primary"
        >
          <X className="h-5 w-5" />
        </button>
      ) : (
        <Link
          href="/?landing"
          aria-label="Back to home"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full text-text-secondary hover:bg-bg-surface-hover hover:text-text-primary"
        >
          <X className="h-5 w-5" />
        </Link>
      )}

      <Wordmark className="text-[26px]" />
      <Title id="login-title" className="display mt-5 text-[30px] leading-[1.1] text-text-primary">
        Log in to Medigify
      </Title>
      <p className="mx-auto mt-3 max-w-[320px] text-[15px] leading-relaxed text-text-secondary">
        One account for the website and the app. Log in to try 5 free MCQs in every subject.
      </p>

      <div className="mt-7">
        <GoogleButton next={next} />
      </div>

      <p className="mt-1 text-xs leading-relaxed text-text-secondary">
        By continuing you agree to the{' '}
        <Link href="/terms" className="underline underline-offset-2 hover:text-text-primary">
          Terms
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-text-primary">
          Privacy Policy
        </Link>
        .
      </p>

      {/* Staging only: renders nothing on medigify.com. */}
      <DemoLoginPanel collapsible next={next} />
    </div>
  );
}
