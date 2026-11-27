'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import LoginCard from './LoginCard';

interface LoginModalValue {
  /** Open the login popup. `next` = where to go after signing in. */
  openLogin: (next?: string) => void;
}

const LoginModalContext = createContext<LoginModalValue | null>(null);

export function useLoginModal(): LoginModalValue {
  const ctx = useContext(LoginModalContext);
  if (!ctx) throw new Error('useLoginModal must be used inside LoginModalProvider');
  return ctx;
}

/** Hosts the login popup once for the whole site. */
export function LoginModalProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ open: boolean; next?: string }>({ open: false });
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const openLogin = useCallback((next?: string) => {
    returnFocus.current = document.activeElement as HTMLElement | null;
    setState({ open: true, next });
  }, []);
  const close = useCallback(() => setState({ open: false }), []);

  useEffect(() => {
    if (!state.open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Focus the Google button without drawing a ring on tap (Tab still shows it).
    panelRef.current?.querySelector<HTMLElement>('button[data-autofocus]')?.focus({ focusVisible: false } as FocusOptions);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      // Keep Tab inside the popup.
      if (e.key === 'Tab' && panelRef.current) {
        const items = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, summary');
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
      returnFocus.current?.focus?.();
    };
  }, [state.open, close]);

  return (
    <LoginModalContext.Provider value={{ openLogin }}>
      {children}
      {state.open && (
        <div
          className="modal-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-black/45 px-4 backdrop-blur-[6px]"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="login-title" className="modal-panel flex w-full justify-center">
            <LoginCard next={state.next} onClose={close} />
          </div>
        </div>
      )}
    </LoginModalContext.Provider>
  );
}

/** A button that opens the login popup (drop-in for "Log in" / "Start free" links). */
export function LoginButton({
  next,
  className = '',
  onClick,
  children,
}: {
  next?: string;
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  const { openLogin } = useLoginModal();
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        onClick?.();
        openLogin(next);
      }}
    >
      {children}
    </button>
  );
}
