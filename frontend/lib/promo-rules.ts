import type { AppliedPromo } from '@/lib/pricing';

/** Columns medigify.com reads from public.promo_codes (managed in admin.medigify.com). */
export interface PromoDbRow {
  code: string;
  discount_per_module: number;
  expires_at: string | null;
  max_uses: number | null;
  active: boolean;
}

export type PromoCheck = { valid: true; promo: AppliedPromo } | { valid: false; reason: string };

/** Upper-case code, or '' when it can't be a real code (same rule as the table CHECK). */
export function normalizeCode(raw: string): string {
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9_-]{3,30}$/.test(code) ? code : '';
}

/** `uses` = completed purchases that used this code. */
export function checkPromo(row: PromoDbRow | null, uses: number, now: Date = new Date()): PromoCheck {
  if (!row) return { valid: false, reason: 'Invalid promo code' };
  if (!row.active) return { valid: false, reason: 'This code is switched off' };
  if (row.expires_at && Date.parse(row.expires_at) <= now.getTime()) return { valid: false, reason: 'This code has expired' };
  if (row.max_uses !== null && uses >= row.max_uses) return { valid: false, reason: 'This code has been fully used' };
  return {
    valid: true,
    promo: { code: row.code, discountPerModule: row.discount_per_module, label: `Rs ${row.discount_per_module} off per module` },
  };
}
