'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { activeModules, derivePlan, type Plan } from '@/lib/plans';
import type { ModuleExpiry } from '@/lib/pricing';

/** Re-check plan when app comes back to foreground, at most this often. */
const REFRESH_AFTER_MS = 5 * 60 * 1000;

interface UserState {
  user: User | null;
  firstName: string | null;
  /** Modules the user owns AND that have not expired. Use this for access checks. */
  purchasedModules: string[];
  /** Every module ever bought, including expired ones (for profile/renewal UI). */
  allPurchasedModules: string[];
  modulesExpiry: ModuleExpiry;
  plan: Plan;
  isLoading: boolean;
  error: string | null;
}

interface UserContextValue extends UserState {
  isPro: boolean;
  isPremium: boolean;
  hasModule: (moduleId: string) => boolean;
  refresh: () => Promise<void>;
}

const EMPTY: UserState = {
  user: null,
  firstName: null,
  purchasedModules: [],
  allPurchasedModules: [],
  modulesExpiry: {},
  plan: 'free',
  isLoading: true,
  error: null,
};

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<UserState>(EMPTY);
  const lastLoadedAt = useRef(0);

  const load = useCallback(async () => {
    const supabase = createClient();
    // getSession reads the local cookie — no network round trip.
    // The server (proxy + RLS) still verifies the token on every data request.
    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user ?? null;

    if (!user) {
      lastLoadedAt.current = Date.now();
      setState({ ...EMPTY, isLoading: false });
      return;
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('first_name, purchased_modules, modules_expiry')
      .eq('id', user.id)
      .single();

    lastLoadedAt.current = Date.now();

    if (error || !profile) {
      setState({ ...EMPTY, user, isLoading: false, error: 'Could not load your subscription status.' });
      return;
    }

    const all = (profile.purchased_modules as string[] | null) ?? [];
    const expiry = (profile.modules_expiry as ModuleExpiry | null) ?? {};
    const active = activeModules(all, expiry);

    setState({
      user,
      firstName: profile.first_name ?? null,
      purchasedModules: active,
      allPurchasedModules: all,
      modulesExpiry: expiry,
      plan: derivePlan(active),
      isLoading: false,
      error: null,
    });
  }, []);

  useEffect(() => {
    const supabase = createClient();
    void Promise.resolve().then(load);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        void load();
      }
    });

    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLoadedAt.current > REFRESH_AFTER_MS) {
        void load();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      subscription.unsubscribe();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  const hasModule = useCallback(
    (moduleId: string) => state.purchasedModules.includes(moduleId),
    [state.purchasedModules],
  );

  const value = useMemo<UserContextValue>(
    () => ({
      ...state,
      isPro: state.plan === 'pro' || state.plan === 'premium',
      isPremium: state.plan === 'premium',
      hasModule,
      refresh: load,
    }),
    [state, hasModule, load],
  );

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used inside <UserProvider>');
  return ctx;
}
