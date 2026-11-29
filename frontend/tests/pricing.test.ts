import { describe, expect, it } from 'vitest';
import { calculateTotal, getEffectivePrice, type AppliedPromo } from '@/lib/pricing';

const AFTER_EARLY_BIRD = new Date('2026-12-01T00:00:00+05:00');
const DURING_EARLY_BIRD = new Date('2026-08-01T00:00:00+05:00');
const promo = (discountPerModule: number): AppliedPromo => ({
  code: 'TEST',
  discountPerModule,
  label: `Rs ${discountPerModule} off per module`,
});

describe('getEffectivePrice', () => {
  it('is the base price with no promo after early bird', () => {
    expect(getEffectivePrice(null, AFTER_EARLY_BIRD)).toMatchObject({ price: 299, appliedDiscount: 'base' });
  });

  it('takes the promo amount off each module', () => {
    expect(getEffectivePrice(promo(100), AFTER_EARLY_BIRD)).toMatchObject({ price: 199, appliedDiscount: 'promo' });
  });

  it('never goes below Rs 1', () => {
    expect(getEffectivePrice(promo(500), AFTER_EARLY_BIRD).price).toBe(1);
  });

  it('uses early bird when it is cheaper than the promo', () => {
    expect(getEffectivePrice(promo(50), DURING_EARLY_BIRD)).toMatchObject({ price: 199, appliedDiscount: 'early_bird' });
  });

  it('uses the promo when it is cheaper than early bird', () => {
    expect(getEffectivePrice(promo(150), DURING_EARLY_BIRD)).toMatchObject({ price: 149, appliedDiscount: 'promo' });
  });
});

describe('calculateTotal', () => {
  it('multiplies the per-module price by the module count', () => {
    expect(calculateTotal(3, promo(100), AFTER_EARLY_BIRD)).toMatchObject({ total: 597, pricePerModule: 199 });
  });
});
