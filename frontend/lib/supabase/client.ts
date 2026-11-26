import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  // We use placeholder keys. In Mock Mode, Supabase will be instantiated
  // but any actual queries will fail naturally or be bypassed by our hooks.
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

/**
 * Current user from the local session cookie — no network round trip.
 * Safe for client-side UI decisions: every database request is still
 * verified server-side by Supabase (RLS) using the same token.
 */
export async function getSessionUser(supabase = createClient()) {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user ?? null;
}
