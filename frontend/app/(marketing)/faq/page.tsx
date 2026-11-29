import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import FAQ from '@/components/FAQ';

export const metadata: Metadata = pageMeta({
  title: 'FAQ',
  description: 'Answers to common questions about Medigify: free questions, exams covered, the app, flashcards and more.',
  path: '/faq',
});

export default function FaqPage() {
  return <FAQ />;
}
