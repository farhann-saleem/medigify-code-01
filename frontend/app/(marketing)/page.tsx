import { BoardsStrip, ClosingCta, Hero, HowItWorks } from '@/components/landing/Landing';
import IntroSplash from '@/components/landing/IntroSplash';

export default function HomePage() {
  return (
    <>
      <IntroSplash />
      <Hero />
      <BoardsStrip />
      <HowItWorks />
      <ClosingCta />

      {/* JSON-LD Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: 'Medigify',
            description:
              "Pakistan's smartest medical question bank with 10,000+ UHS past paper MCQs.",
            url: 'https://medigify.com',
            applicationCategory: 'EducationalApplication',
            operatingSystem: 'Any',
            browserRequirements: 'Requires a modern web browser',
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'PKR',
            },
          }),
        }}
      />
    </>
  );
}
