import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import LoginCard from '@/components/auth/LoginCard';
import { safeNext } from '@/lib/next-path';

export const metadata: Metadata = pageMeta({
  title: 'Log in',
  description: 'Log in to Medigify with your Google account.',
  path: '/login',
});

/**
 * Full-page version of the login popup, for direct visits and redirects
 * (e.g. a guest opening /practice). Same card, same look.
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-bg-surface px-4 py-10">
      <div className="modal-panel flex w-full justify-center">
        <LoginCard next={safeNext(next)} asPage />
      </div>
    </main>
  );
}
