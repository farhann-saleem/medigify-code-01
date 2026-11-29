'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Check, Shield, FlaskConical, BarChart3,
  Tag, Loader2, } from 'lucide-react';
import { MODULES, PRICES, isEarlyBird, getEffectivePrice, calculateTotal, getDaysRemaining, modulesByYearAndBlock, type AppliedPromo } from '@/lib/pricing';
import { useUserPlan } from '@/hooks/useUserPlan';
import SubscribeButton from './SubscribeButton';

export default function PricingPage() {
  const { purchasedModules, modulesExpiry, isLoading } = useUserPlan();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | undefined>();
  const [promoLabel, setPromoLabel] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);

  const earlyBird = isEarlyBird();
  const { price: effectivePrice } = getEffectivePrice(appliedPromo);
  const selectedModules = Array.from(selected);
  const { total, pricePerModule, label: discountLabel } = calculateTotal(
    selectedModules.length,
    appliedPromo,
  );

  const toggleModule = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    const unowned = MODULES.filter((m) => !purchasedModules.includes(m.id)).map((m) => m.id);
    setSelected(new Set(unowned));
  };

  const handleValidatePromo = async () => {
    const code = promoInput.trim();
    if (!code) return;

    setPromoError(null);
    setPromoLoading(true);

    try {
      const res = await fetch('/api/payment/validate-promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();

      if (data.valid) {
        setAppliedPromo({ code: data.code, discountPerModule: data.discountPerModule, label: data.label });
        setPromoLabel(data.label);
        setPromoError(null);
      } else {
        setPromoError(data.error ?? 'Invalid promo code');
        setAppliedPromo(undefined);
        setPromoLabel(null);
      }
    } catch {
      setPromoError('Could not validate code');
    } finally {
      setPromoLoading(false);
    }
  };

  const clearPromo = () => {
    setAppliedPromo(undefined);
    setPromoLabel(null);
    setPromoInput('');
    setPromoError(null);
  };

  const savingsPerModule = PRICES.base - effectivePrice;
  const totalSavings = savingsPerModule * selectedModules.length;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-16">
      {/* Header */}
      <div className="mb-10">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <span className="label-mono">Pricing</span>
          <span className="label-mono">Rs {effectivePrice} / module · 1 year</span>
        </div>
        <h1 className="display mt-8 text-[64px] text-text-primary md:text-8xl">
          Unlock
          <br />
          your modules.
        </h1>
        <p className="mt-4 max-w-md text-text-secondary">Pick what you need. Pay once, practise unlimited for a year.</p>
      </div>

      {/* Early Bird Banner */}
      {earlyBird && (
        <div className="mb-10 rounded-xl border border-warning/30 bg-warning/5 p-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-1">
            
            <span className="font-heading font-semibold text-text-primary">Early Bird Pricing Active</span>
          </div>
          <p className="text-sm text-text-secondary">
            <span className="line-through text-text-secondary/60">Rs {PRICES.base}</span>{' '}
            <span className="font-bold text-warning">Rs {PRICES.earlyBird}</span> per module until Aug 15, 2026
          </p>
        </div>
      )}

      {/* Module Grid */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="label-mono">Select modules</h2>
          {purchasedModules.length < MODULES.length && (
            <button
              onClick={selectAll}
              className="label-mono !text-text-primary underline underline-offset-4 cursor-pointer"
            >
              Select all available
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-8">
            {modulesByYearAndBlock().map((y) => (
              <section key={y.year} aria-labelledby={`year-${y.year}`}>
                <h3 id={`year-${y.year}`} className="display mb-2 text-[26px] text-text-primary">
                  {y.label}
                </h3>
                {y.blocks.map((b) => (
                  <div key={b.block} className="mt-4">
                    <p className="label-mono mb-1">{b.block}</p>
                    <ul className="border-t border-border">
                      {b.modules.map((mod) => {
                    const owned = purchasedModules.includes(mod.id);
                    const isSelected = selected.has(mod.id);
                    const expiryDate = modulesExpiry[mod.id];
                    const daysLeft = expiryDate ? getDaysRemaining(expiryDate) : null;

                    return (
                      <li key={mod.id} className="border-b border-border">
                        <button
                          onClick={() => !owned && toggleModule(mod.id)}
                          disabled={owned}
                          aria-pressed={isSelected}
                          className={`flex w-full items-center gap-4 py-4 text-left ${owned ? 'cursor-default' : 'cursor-pointer'}`}
                        >
                          <span className="label-mono w-6">{mod.number}</span>
                          <span className="flex-1">
                            <span className="display block text-2xl text-text-primary md:text-3xl">{mod.label}</span>
                            {owned && daysLeft !== null && (
                              <span className={`label-mono ${daysLeft <= 30 ? '!text-warning' : ''}`}>Owned · {daysLeft} days left</span>
                            )}
                          </span>
                          {owned ? (
                            <span className="label-mono !text-success">Owned</span>
                          ) : (
                            <>
                              <span className="tabular text-sm text-text-secondary">Rs {effectivePrice}</span>
                              <span
                                className={`flex h-6 w-6 items-center justify-center rounded-md border ${
                                  isSelected ? 'btn-solid border-transparent' : 'border-text-secondary/50'
                                }`}
                              >
                                {isSelected && <Check className="h-4 w-4" />}
                              </span>
                            </>
                          )}
                        </button>
                      </li>
                    );
                      })}
                    </ul>
                  </div>
                ))}
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Promo Code Section */}
      <div className="mb-8">
        <div className="bg-bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <Tag className="w-4 h-4 text-text-secondary" />
            <span className="text-sm font-medium text-text-primary">Promo Code</span>
          </div>
          {appliedPromo ? (
            <div className="flex items-center justify-between bg-success/10 border border-success/20 rounded-lg px-4 py-3">
              <div className="flex items-center gap-2">
                <Check className="w-4 h-4 text-success" />
                <span className="text-sm font-medium text-success">
                  {appliedPromo.code} applied ({promoLabel})
                </span>
              </div>
              <button
                onClick={clearPromo}
                className="text-xs text-text-secondary hover:text-error cursor-pointer"
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="Enter code"
                className="flex-1 rounded-lg border-0 py-2.5 px-3 bg-bg-primary text-text-primary ring-1 ring-inset ring-border focus:ring-2 focus:ring-accent text-sm"
              />
              <button
                onClick={handleValidatePromo}
                disabled={promoLoading || !promoInput.trim()}
                className="px-4 py-2.5 rounded-lg bg-bg-primary border border-border text-sm font-medium text-text-primary hover:bg-bg-surface-hover disabled:opacity-50 transition-colors cursor-pointer"
              >
                {promoLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Apply'}
              </button>
            </div>
          )}
          {promoError && (
            <p className="text-xs text-error mt-2">{promoError}</p>
          )}
          {earlyBird && !appliedPromo && (
            <p className="text-xs text-text-secondary mt-2">
              Early bird discount (Rs {PRICES.earlyBird}/module) is already applied and beats most promo codes.
            </p>
          )}
        </div>
      </div>

      {/* Sticky Checkout Bar */}
      {selectedModules.length > 0 && (
        <div className="mb-10">
          <div className="rounded-2xl border border-text-primary p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  
                  <span className="font-heading font-semibold text-text-primary">
                    {selectedModules.length} module{selectedModules.length > 1 ? 's' : ''} selected
                  </span>
                </div>
                <p className="text-sm text-text-secondary">
                  Rs {pricePerModule} x {selectedModules.length} = Rs {total.toLocaleString()}
                  {totalSavings > 0 && (
                    <span className="ml-2 text-success font-medium">
                      (Save Rs {totalSavings.toLocaleString()})
                    </span>
                  )}
                </p>
                <p className="text-xs text-text-secondary mt-0.5">
                  {discountLabel} pricing
                </p>
              </div>
            </div>
            <SubscribeButton
              selectedModules={selectedModules}
              promoCode={appliedPromo?.code}
              total={total}
            />
          </div>
        </div>
      )}

      {/* Free tier info */}
      {purchasedModules.length === 0 && selectedModules.length === 0 && (
        <div className="mb-10 text-center">
          <div className="bg-bg-surface border border-border rounded-xl p-6">
            <p className="text-text-secondary text-sm mb-3">
              Already using Medigify for free? You get <span className="font-semibold text-text-primary">5 MCQs per subject</span> per session.
              Unlock modules for unlimited access.
            </p>
            <Link href="/login" className="text-text-primary text-sm font-semibold underline underline-offset-4">
              Create a free account
            </Link>
          </div>
        </div>
      )}

      {/* Trust bar */}
      <div className="border-t border-border pt-12 grid grid-cols-1 sm:grid-cols-3 gap-8 text-center">
        <div className="flex flex-col items-center gap-2">
          <Shield className="w-6 h-6 text-text-primary" />
          <h3 className="font-heading font-semibold text-text-primary">Secure & Private</h3>
          <p className="text-text-secondary text-sm">Your data is fully encrypted and securely stored, ensuring complete privacy and protection</p>
        </div>
        <div className="flex flex-col items-center gap-2">
          <FlaskConical className="w-6 h-6 text-text-primary" />
          <h3 className="font-heading font-semibold text-text-primary">Exam-Focused</h3>
          <p className="text-text-secondary text-sm">Carefully curated, high-yield questions designed specifically according to UHS exam patterns, helping you study smarter</p>
        </div>
        <div className="flex flex-col items-center gap-2">
          <BarChart3 className="w-6 h-6 text-text-primary" />
          <h3 className="font-heading font-semibold text-text-primary">Track Progress</h3>
          <p className="text-text-secondary text-sm">Get detailed insights into your performance, identify weak areas, and continuously improve with a clear, data-driven view.</p>
        </div>
      </div>
    </div>
  );
}
