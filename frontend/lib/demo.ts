import 'server-only';

import { ALL_MODULE_IDS } from '@/lib/pricing';

/**
 * STAGING-ONLY one-tap test logins.
 *
 * Enabled only when BOTH are true:
 *   1. running on a Vercel Preview deployment, or local `next dev`
 *   2. connected to the STAGING Supabase project (hard-coded ref below)
 * So it can never switch on against the production database, even if the
 * code is deployed to production.
 */
const STAGING_PROJECT_REF = 'alkwdqwyggcfwbfixhcq';

export function isDemoLoginEnabled(): boolean {
  const onStagingDb = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').includes(STAGING_PROJECT_REF);
  const vercelEnv = process.env.VERCEL_ENV; // 'production' | 'preview' | 'development' | undefined (local)
  const isPreviewOrLocal =
    vercelEnv === 'preview' || (vercelEnv === undefined && process.env.NODE_ENV === 'development');
  return onStagingDb && isPreviewOrLocal;
}

export interface DemoPersona {
  id: 'free' | 'pro' | 'premium';
  label: string;
  description: string;
  email: string;
  firstName: string;
  modules: string[];
}

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    id: 'free',
    label: 'Free student',
    description: 'No modules: 5 MCQs per subject, paywall banners',
    email: 'demo.free@medigify-staging.test',
    firstName: 'Free',
    modules: [],
  },
  {
    id: 'pro',
    label: 'Pro student',
    description: 'Owns Musculoskeletal + Cardiovascular',
    email: 'demo.pro@medigify-staging.test',
    firstName: 'Pro',
    modules: ['Module 04: Cardiovascular-I', 'Module 03: Musculoskeletal & Locomotion-I'],
  },
  {
    id: 'premium',
    label: 'Premium student',
    description: 'All 5 modules unlocked',
    email: 'demo.premium@medigify-staging.test',
    firstName: 'Premium',
    modules: [...ALL_MODULE_IDS],
  },
];
