/**
 * Sellable modules. `id` is the exact module name stored on questions and in
 * profiles.purchased_modules, so never rename one without a migration.
 */
export const MODULES = [
  { id: 'Module 01: Foundation-I', label: 'Foundation-I', number: '01', block: 'Block 1', year: 1 },
  { id: 'Module 02: Hematopoietic & Lymphatic-I', label: 'Hematopoietic & Lymphatic-I', number: '02', block: 'Block 1', year: 1 },
  { id: 'Module 03: Musculoskeletal & Locomotion-I', label: 'Musculoskeletal & Locomotion-I', number: '03', block: 'Block 2', year: 1 },
  { id: 'Module 04: Cardiovascular-I', label: 'Cardiovascular-I', number: '04', block: 'Block 3', year: 1 },
  { id: 'Module 05: Respiratory-I', label: 'Respiratory-I', number: '05', block: 'Block 3', year: 1 },
] as const;

export type ModuleInfo = (typeof MODULES)[number];

export const YEAR_LABEL: Record<number, string> = { 1: '1st Year', 2: '2nd Year', 3: '3rd Year', 4: '4th Year', 5: '5th Year' };

/** Modules grouped Year > Block, in order. */
export function modulesByYearAndBlock() {
  const years = new Map<number, Map<string, ModuleInfo[]>>();
  for (const m of MODULES) {
    const blocks = years.get(m.year) ?? new Map<string, ModuleInfo[]>();
    blocks.set(m.block, [...(blocks.get(m.block) ?? []), m]);
    years.set(m.year, blocks);
  }
  return [...years].map(([year, blocks]) => ({
    year,
    label: YEAR_LABEL[year] ?? `Year ${year}`,
    blocks: [...blocks].map(([block, modules]) => ({ block, modules })),
  }));
}

/** Short display name for a module id ("Module 04: Cardiovascular-I" -> "Cardiovascular-I"). */
export function moduleLabel(id: string): string {
  return MODULES.find((m) => m.id === id)?.label ?? id.replace(/^Module\s+\d+:\s*/, '');
}

export const ALL_MODULE_IDS: string[] = MODULES.map((m) => m.id);

export const PRICES = {
  base: 299,
  earlyBird: 199,
} as const;

export const EARLY_BIRD_DEADLINE = new Date('2026-08-15T23:59:59+05:00');
export const MODULE_VALIDITY_DAYS = 365;

/** A promo code that passed lookupPromo() (lib/promo.ts). Codes live in the promo_codes table. */
export interface AppliedPromo {
  code: string;
  discountPerModule: number;
  label: string;
}

export function isEarlyBird(now: Date = new Date()): boolean {
  return now < EARLY_BIRD_DEADLINE;
}

type PriceOption = { price: number; appliedDiscount: 'early_bird' | 'promo' | 'base'; label: string };

/** Cheapest of: base, early bird (while active), base minus promo (never below Rs 1). */
export function getEffectivePrice(promo?: AppliedPromo | null, now: Date = new Date()): PriceOption {
  const options: PriceOption[] = [{ price: PRICES.base, appliedDiscount: 'base', label: 'Standard' }];
  if (isEarlyBird(now)) options.push({ price: PRICES.earlyBird, appliedDiscount: 'early_bird', label: 'Early Bird' });
  if (promo) {
    options.push({ price: Math.max(1, PRICES.base - promo.discountPerModule), appliedDiscount: 'promo', label: promo.label });
  }
  return options.reduce((best, o) => (o.price < best.price ? o : best));
}

/** Expiry map: module_id -> ISO date string */
export type ModuleExpiry = Record<string, string>;

export function getDaysRemaining(expiresAt: string): number {
  const diff = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

export function isModuleExpired(expiresAt: string): boolean {
  return getDaysRemaining(expiresAt) <= 0;
}

export function calculateTotal(
  moduleCount: number,
  promo?: AppliedPromo | null,
  now: Date = new Date(),
): { total: number; pricePerModule: number; appliedDiscount: string; label: string } {
  const { price, appliedDiscount, label } = getEffectivePrice(promo, now);
  return { total: price * moduleCount, pricePerModule: price, appliedDiscount, label };
}
