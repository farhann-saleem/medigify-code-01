import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import PolicyPage from '@/components/layout/PolicyPage';

export const metadata: Metadata = pageMeta({
  title: 'Privacy Policy',
  description: 'How Medigify collects, uses and protects your personal data.',
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy Policy"
      intro={[
        'Your privacy is important to us. This policy explains how Medigify collects, uses, and protects your information.',
      ]}
      sections={[
        {
          heading: '1. Information We Collect',
          paragraphs: [
            'We collect anonymous usage analytics through Vercel Analytics to understand how visitors interact with Medigify. This includes page views, referral sources, browser type, device type, operating system, and geographic region. This data is aggregated and does not personally identify you.',
            'When you create an account, we collect your name, email address, and learning progress data (answers, flashcards and test results) to provide personalized services.',
            'You can also choose to tell us your exam body, college and year of study. These details are optional and you can change them at any time in your Profile.',
          ],
        },
        {
          heading: '2. Signing In With Google',
          paragraphs: [
            'Medigify accounts use Google Sign-In. When you continue with Google, Google shares your name, email address, profile picture and a Google account ID with us. We use these only to create and secure your account and to show your name in the app.',
            'We do not get your Google password, and we do not access your Gmail, contacts, Drive or any other Google data. Our use of information received from Google follows the Google API Services User Data Policy, including its Limited Use requirements.',
            'You can remove Medigify\'s access at any time from your Google Account settings, under Security, Third-party apps with account access.',
          ],
        },
        {
          heading: '3. Analytics & Cookies',
          paragraphs: [
            'Medigify uses Vercel Analytics, a privacy-focused analytics service provided by Vercel Inc. Vercel Analytics does not use cookies and does not collect personal data. It collects anonymous, aggregated data about page views and web vitals performance metrics. No cross-site tracking or advertising profiles are created from this data.',
            'For more details, see Vercel\'s privacy policy at https://vercel.com/legal/privacy-policy.',
            'To keep you logged in, Medigify sets essential login cookies. They are needed for the site to work and are not used for tracking or advertising.',
          ],
        },
        {
          heading: '4. How We Use Information',
          paragraphs: [
            'Analytics data is used to understand usage patterns, improve site performance, and enhance the learning experience. Account information is used to personalize your learning, track progress, and communicate service updates.',
          ],
        },
        {
          heading: '5. Data Security',
          paragraphs: [
            'We implement industry-standard security measures to protect your information. Analytics data is processed by Vercel on their secure infrastructure. However, no method of electronic transmission is 100% secure.',
          ],
        },
        {
          heading: '6. Third Parties',
          paragraphs: [
            'We use Vercel Inc. as our hosting and analytics provider, Supabase to store account and learning data, Google for sign-in, and our payment provider (Swich) to process module purchases. Payment card details are handled by the payment provider and are never stored by Medigify.',
            'We do not sell, trade, or share your personal information with third parties except as required by law or as described in this policy.',
          ],
        },
        {
          heading: '7. Your Rights',
          paragraphs: [
            'Since Vercel Analytics does not collect personal data or use cookies, no opt-out is required for analytics. For account-related data, you may request access, correction, or deletion of your account and personal information by calling us on +92 300 4084760.',
          ],
        },
        {
          heading: '8. Changes',
          paragraphs: [
            'We may update this policy from time to time. Please check back periodically for changes.',
          ],
        },
      ]}
      lastUpdated="November 2026"
    />
  );
}
