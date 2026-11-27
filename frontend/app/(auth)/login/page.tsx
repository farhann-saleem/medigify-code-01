import type { Metadata } from 'next';
import GoogleButton from '@/components/auth/GoogleButton';
import DemoLoginPanel from '@/components/app/DemoLoginPanel';

export const metadata: Metadata = {
  title: 'Log in',
  description: 'Log in or create your Medigify account with Google.',
};

/** One page for both logging in and signing up: Google only. */
export default function LoginPage() {
  return (
    <div>
      <div className="enter">
        <p className="label-mono">Welcome to Medigify</p>
        <h1 className="display mt-3 text-[40px] leading-[1.05] text-text-primary sm:text-[46px]">
          Log in or
          <br />
          <span className="text-text-secondary">create your account</span>
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-text-secondary">
          One tap with your Google account. New here? We&apos;ll ask a few quick details next, then you&apos;re in.
        </p>
      </div>

      <div className="enter mt-8" style={{ animationDelay: '120ms' }}>
        <GoogleButton />
      </div>

      {/* Staging only: renders nothing on medigify.com. */}
      <div className="mt-6">
        <DemoLoginPanel />
      </div>
    </div>
  );
}
