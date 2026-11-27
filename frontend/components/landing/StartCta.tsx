'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { LoginButton } from '@/components/auth/LoginModal';

/** Landing CTA: logged in → straight into the app (Home); visitors → login popup. */
export default function StartCta({ className = '' }: { className?: string }) {
  const { user, isLoading } = useUser();
  const loggedIn = !isLoading && !!user;
  const cls = `btn-solid inline-flex min-h-[60px] items-center gap-2.5 rounded-2xl px-8 text-[17px] font-semibold ${className}`;
  if (loggedIn) {
    return (
      <Link href="/dashboard" className={cls}>
        Start MCQs <ArrowRight className="h-5 w-5" />
      </Link>
    );
  }
  return (
    <LoginButton className={cls}>
      Start MCQs free <ArrowRight className="h-5 w-5" />
    </LoginButton>
  );
}
