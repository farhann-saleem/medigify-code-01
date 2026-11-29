import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Pricing',
  description: 'Start free with 5 MCQs per subject. Unlock full modules of UHS past paper MCQs, flashcards and timed tests for a year.',
  path: '/pricing',
});

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
