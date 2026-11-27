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
        'Yes! Create a free account and all your practice history, scores, and flashcards are saved automatically to your dashboard.',
    },
  ];

  return (
    <section id="faq" className="scroll-mt-16 border-t border-border py-16 md:py-24" aria-labelledby="faq-heading">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 md:grid-cols-[1fr_1.4fr]">
        <h2
          id="faq-heading"
          className="display text-5xl md:text-7xl text-text-primary"
        >
          Questions,
          <br />
          answered.
        </h2>
        <div>
          <Accordion items={faqItems} />
        </div>
      </div>
    </section>
  );
}
