import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { checkPromo, normalizeCode, type PromoCheck, type PromoDbRow } from '@/lib/promo-rules';

/** Looks a code up in public.promo_codes and applies the validity rules. Server only. */
export async function lookupPromo(raw: string): Promise<PromoCheck> {
  const code = normalizeCode(raw);
  if (!code) return { valid: false, reason: 'Invalid promo code' };

  const db = createAdminClient();
  const { data, error } = await db
    .from('promo_codes')
    .select('code, discount_per_module, expires_at, max_uses, active')
    .eq('code', code)
    .maybeSingle();
  if (error) {
    console.error('[promo] lookup failed', error.message);
    return { valid: false, reason: 'Could not check this code. Please try again.' };
  }
  const row = data as PromoDbRow | null;
  if (!row) return checkPromo(null, 0);

  let uses = 0;
  if (row.max_uses !== null) {
    const { count, error: countError } = await db
      .from('purchases')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'completed')
      .eq('promo_code', code);
    if (countError) {
      console.error('[promo] usage count failed', countError.message);
      return { valid: false, reason: 'Could not check this code. Please try again.' };
    }
    uses = count ?? 0;
  }
  return checkPromo(row, uses);
}
