import { describe, expect, it } from 'vitest';
import { checkPromo, normalizeCode, type PromoDbRow } from '@/lib/promo-rules';

const NOW = new Date('2026-12-01T12:00:00Z');
const row = (over: Partial<PromoDbRow> = {}): PromoDbRow => ({
  code: 'ALI100', discount_per_module: 100, expires_at: null, max_uses: null, active: true, ...over,
});

describe('normalizeCode', () => {
  it('trims and upper-cases', () => expect(normalizeCode('  ali100 ')).toBe('ALI100'));
  it('rejects bad characters', () => expect(normalizeCode('ali 100!')).toBe(''));
});

describe('checkPromo', () => {
  it('rejects a missing code', () => {
    expect(checkPromo(null, 0, NOW)).toEqual({ valid: false, reason: 'Invalid promo code' });
  });
  it('rejects a switched-off code', () => {
    expect(checkPromo(row({ active: false }), 0, NOW)).toEqual({ valid: false, reason: 'This code is switched off' });
  });
  it('rejects an expired code', () => {
    expect(checkPromo(row({ expires_at: '2026-11-30T18:59:59Z' }), 0, NOW)).toEqual({ valid: false, reason: 'This code has expired' });
  });
  it('rejects a used-up code', () => {
    expect(checkPromo(row({ max_uses: 5 }), 5, NOW)).toEqual({ valid: false, reason: 'This code has been fully used' });
  });
  it('accepts a good code', () => {
    expect(checkPromo(row({ max_uses: 5, expires_at: '2026-12-31T18:59:59Z' }), 4, NOW)).toEqual({
      valid: true,
      promo: { code: 'ALI100', discountPerModule: 100, label: 'Rs 100 off per module' },
    });
  });
});
