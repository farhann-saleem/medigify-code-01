'use client';

import { useUser } from '@/hooks/useUser';

/**
 * Plan + module access for the current user.
 * Thin wrapper over the shared <UserProvider> — loads once per app session
 * instead of once per component.
 */
export function useUserPlan() {
  const {
    plan,
    isPro,
    isPremium,
    purchasedModules,
    allPurchasedModules,
    modulesExpiry,
    isLoading,
    error,
    hasModule,
    refresh,
  } = useUser();

  return {
    plan,
    isPro,
    isPremium,
    purchasedModules,
    allPurchasedModules,
    modulesExpiry,
    isLoading,
    error,
    hasModule,
    refresh,
  };
}
