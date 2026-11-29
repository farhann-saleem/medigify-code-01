import type { Metadata, Viewport } from 'next';
import { Space_Grotesk, Inter } from 'next/font/google';
import { ThemeProvider } from '@/hooks/useTheme';
import { UserProvider } from '@/hooks/useUser';
import { LoginModalProvider } from '@/components/auth/LoginModal';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';
import { HOME_DESCRIPTION, HOME_TITLE, pageMeta } from '@/lib/seo';

// Medigify's original typefaces: Space Grotesk for headings, Inter for text.
const display = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  display: 'swap',
});

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: HOME_TITLE,
    template: '%s | Medigify',
  },
  description: HOME_DESCRIPTION,
  keywords: [
    'medical MCQs',
    'UHS past papers',
    'Pakistani medical students',
    'Medigify',
    'medical exam preparation',
    'flashcards',
    'mock tests',
    'MBBS MCQs',
  ],
  authors: [{ name: 'Medigify' }],
  creator: 'Medigify',
  metadataBase: new URL('https://medigify.com'),
  ...(({ openGraph, twitter }) => ({ openGraph, twitter }))(pageMeta({ description: HOME_DESCRIPTION, path: '/' })),
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    title: 'Medigify',
    statusBarStyle: 'black-translucent',
  },
  // Brain logo, ice on graphite (scripts/brand/make_assets.py). app/favicon.ico is
  // linked by Next.js itself; these add sharper PNG sizes.
  icons: {
    icon: [
      { url: '/brand/favicon-32.png', type: 'image/png', sizes: '32x32' },
      { url: '/brand/icon-192.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: '/brand/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#172226',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${inter.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body className="min-h-screen flex flex-col">
        <ThemeProvider>
          <UserProvider>
            <LoginModalProvider>{children}</LoginModalProvider>
          </UserProvider>
        </ThemeProvider>
        <Analytics />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'EducationalOrganization',
              name: 'Medigify',
              url: 'https://medigify.com',
              logo: 'https://medigify.com/brand/icon-512.png',
              description:
                "Pakistan's Smartest Medical Question Bank. Ace your medical exams with UHS past papers, spaced-repetition flashcards, and exam-realistic mock tests.",
              sameAs: [],
            }),
          }}
        />
      </body>
    </html>
  );
}
