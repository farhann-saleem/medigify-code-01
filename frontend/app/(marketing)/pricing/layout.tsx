import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Start free with 5 MCQs per subject. Unlock full modules of UHS past paper MCQs, flashcards and timed tests for a year.',
  alternates: { canonical: '/pricing' },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
