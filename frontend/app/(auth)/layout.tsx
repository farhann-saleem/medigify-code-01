import Link from 'next/link';
import Wordmark from '@/components/brand/Wordmark';
import ThemeToggle from '@/components/ui/ThemeToggle';

/** Simple full-screen shell for the after-login welcome form (no marketing header/footer). */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-[calc(env(safe-area-inset-top)+14px)] sm:px-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/?landing" aria-label="Medigify home" className="rounded-md py-1">
          <Wordmark className="text-[22px]" />
        </Link>
        <ThemeToggle compact />
      </header>
      <main id="main-content" className="flex flex-1 items-start justify-center py-8 sm:items-center">
        <div className="w-full max-w-[440px]">{children}</div>
      </main>
    </div>
  );
}
