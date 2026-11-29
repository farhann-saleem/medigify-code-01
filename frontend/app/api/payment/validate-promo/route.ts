import { NextRequest, NextResponse } from 'next/server';
import { getEffectivePrice } from '@/lib/pricing';
import { lookupPromo } from '@/lib/promo';

export async function POST(request: NextRequest) {
  let body: { code?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const code = body.code?.trim();
  if (!code) {
    return NextResponse.json({ error: 'No promo code provided' }, { status: 400 });
  }

  const result = await lookupPromo(code);
  if (!result.valid) {
    return NextResponse.json({ valid: false, error: result.reason });
  }

  const { price, appliedDiscount } = getEffectivePrice(result.promo);
  return NextResponse.json({
    valid: true,
    code: result.promo.code,
    discountPerModule: result.promo.discountPerModule,
    label: result.promo.label,
    pricePerModule: price,
    appliedDiscount,
  });
}
