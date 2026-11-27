import Link from 'next/link';
import Accordion from '@/components/ui/Accordion';

export default function FAQ() {
  const faqItems = [
    {
      question: 'Is Medigify free?',
      answer:
        'Yes. Every subject gives you five free questions per session, with full explanations, flashcards and tests. Unlocking a module gives you every question in it for a year.',
    },
    {
      question: 'Which exams do you cover?',
      answer:
        'At launch, our platform features high-yield content specifically for the UHS curriculum. However, we are in the process of rapidly expanding our database to include other examining bodies to support more medical students.',
    },
    {
      question: 'Can I use it on my phone?',
      plain: 'Absolutely. Medigify is built mobile-first as a Progressive Web App. Install it from your browser, no app store needed.',
      answer: (
        <>
          Absolutely. Medigify is built mobile-first as a Progressive Web App. Install it from your browser, no app store needed.{" "}
          <div className="inline-block mt-1">
            <Link
              href="/pwa-guide"
              className="text-text-primary underline underline-offset-4 hover:text-text-secondary font-medium transition-colors"
            >
              Learn more
            </Link>
          </div>
        </>
      ),
    },
    {
      question: 'How do flashcards work?',
      answer:
        "Every question you get wrong is added to your Cards automatically, and you can add any question yourself. Spaced repetition brings each card back right before you would forget it.",
    },
    {
      question: 'I found a mistake in a question.',
      answer:
        'Use report button on any MCQ, Flashcard or Notes. Our team regularly reviews all reports and ensures they’re corrected timely.',
    },
    {
      question: 'Will my progress be saved?',
      answer:
        'Yes. Log in with Google and all your practice history, test results and flashcards are saved to your account, on the website and the app.',
    },
  ];

  // FAQPage structured data for search results (static text, '<' escaped).
  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: typeof f.answer === 'string' ? f.answer : (f.plain ?? '') },
    })),
  }).replace(/</g, '\\u003c');

  return (
    <section className="py-12 md:py-20" aria-labelledby="faq-heading">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema }} />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 md:grid-cols-[1fr_1.4fr]">
        <div>
          <h1 id="faq-heading" className="display text-5xl text-text-primary md:text-7xl">
            Questions,
            <br />
            answered
          </h1>
          <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-text-secondary">
            Still stuck? Call us on{' '}
            <a href="tel:+923004084760" className="font-semibold text-text-primary underline underline-offset-4">
              +92 300 4084760
            </a>
            .
          </p>
        </div>
        <div>
          <Accordion items={faqItems} />
        </div>
      </div>
    </section>
  );
}
