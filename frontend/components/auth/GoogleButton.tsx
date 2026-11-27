'use client';

import { useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { safeNext } from '@/lib/next-path';
import { useTheme } from '@/hooks/useTheme';

/**
 * "Continue with Google" via Google Identity Services, straight on the page
 * (no Supabase redirect): Google hands us an ID token, Supabase turns it into
 * our session (signInWithIdToken), then we go to `next`. The proxy sends
 * first-time users to /welcome once (optional details).
 *
 * Client ID: NEXT_PUBLIC_GOOGLE_CLIENT_ID, or the built-in fallback below.
 * Google must also be turned on in that Supabase project (Auth, Providers).
 */

// The client ID is public (it ships to every browser anyway). The env var
// wins; the fallback keeps staging and production working without it.
const CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '421411437431-mk9uhcmakfqa02oifi5l3pjvfgajmrpe.apps.googleusercontent.com';
const GSI_SRC = 'https://accounts.google.com/gsi/client';

interface GoogleCredentialResponse {
  credential: string;
}
interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (r: GoogleCredentialResponse) => void;
    nonce?: string;
    use_fedcm_for_prompt?: boolean;
    context?: 'signin' | 'signup' | 'use';
  }): void;
  renderButton(
    el: HTMLElement,
    options: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      logo_alignment?: 'left' | 'center';
      width?: number;
    },
  ): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

let gsiPromise: Promise<void> | null = null;
function loadGsi(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  gsiPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = GSI_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      gsiPromise = null;
      reject(new Error('Could not load Google sign-in'));
    };
    document.head.appendChild(s);
  });
  return gsiPromise;
}

/** Random nonce: the raw value goes to Supabase, its SHA-256 hex goes to Google. */
async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return { raw, hashed };
}

/** Google's multicolour "G" mark (placeholder button only). */
function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function GoogleButton({ next }: { next?: string }) {
  const slotRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  const [status, setStatus] = useState<'loading' | 'ready' | 'signing-in' | 'error'>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;

    (async () => {
      try {
        await loadGsi();
        const nonce = await makeNonce();
        const gsi = window.google?.accounts.id;
        const slot = slotRef.current;
        if (cancelled || !gsi || !slot) return;

        gsi.initialize({
          client_id: CLIENT_ID,
          nonce: nonce.hashed,
          context: 'signin',
          use_fedcm_for_prompt: true,
          callback: async ({ credential }) => {
            setStatus('signing-in');
            setMessage(null);
            const supabase = createClient();
            const { error } = await supabase.auth.signInWithIdToken({
              provider: 'google',
              token: credential,
              nonce: nonce.raw,
            });
            if (error) {
              console.error('[google] sign-in failed:', error.message);
              setStatus('error');
              setMessage('Google sign-in didn’t work. Please try again.');
              return;
            }
            // Full load so the proxy and every part of the app see the new session.
            window.location.href = safeNext(next);
          },
        });

        slot.replaceChildren();
        gsi.renderButton(slot, {
          type: 'standard',
          theme: theme === 'light' ? 'filled_black' : 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'center',
          width: Math.min(360, Math.max(240, Math.floor(slot.getBoundingClientRect().width))),
        });
        setStatus('ready');
      } catch (e) {
        console.error('[google]', e);
        if (!cancelled) {
          setStatus('error');
          setMessage('Couldn’t load Google sign-in. Check your connection and try again.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [next, theme]);

  // Not configured yet: same-looking placeholder that explains.
  if (!CLIENT_ID) {
    return (
      <div>
        <button
          type="button"
          data-autofocus
          onClick={() => setNotice(true)}
          className="btn-solid flex h-[52px] w-full items-center justify-center gap-3 rounded-2xl px-5 text-[16px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primary"
        >
          <GoogleG />
          Continue with Google
        </button>
        <p aria-live="polite" className="mt-2 min-h-5 text-center text-sm text-text-secondary">
          {notice ? 'Google sign-in is being set up. It goes live soon.' : ''}
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="relative flex min-h-[44px] w-full justify-center">
        {/* Google renders its official button in here. */}
        <div ref={slotRef} className={`w-full max-w-[360px] ${status === 'signing-in' ? 'pointer-events-none opacity-50' : ''}`} />
        {status === 'loading' && <div aria-hidden className="absolute inset-0 mx-auto h-[44px] max-w-[360px] animate-pulse rounded-full bg-bg-surface-hover" />}
      </div>
      <p aria-live="polite" className={`mt-2 min-h-5 text-center text-sm ${status === 'error' ? 'text-error' : 'text-text-secondary'}`}>
        {status === 'signing-in' ? 'Signing you in…' : (message ?? '')}
      </p>
    </div>
  );
}
