'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useUser } from '@/hooks/useUser';

/** Landing CTA: logged in → straight into the app (Home); new visitors → sign up. */
export default function StartCta({ className = '' }: { className?: string }) {
  const { user, isLoading } = useUser();
  const loggedIn = !isLoading && !!user;
  return (
    <Link
      href={loggedIn ? '/dashboard' : '/signup'}
      className={`btn-solid inline-flex min-h-[52px] items-center gap-2 rounded-xl px-6 font-semibold ${className}`}
    >
      {loggedIn ? 'Start MCQs' : 'Start MCQs free'} <ArrowRight className="h-5 w-5" />
    </Link>
  );
}
