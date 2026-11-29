import type { Metadata } from 'next';

/**
 * Link previews (WhatsApp, Facebook, LinkedIn, X) and search metadata for a
 * public page. Each page shares with its own title and link; the picture is
 * the Medigify logo (public/brand/og-image.png, made by
 * scripts/brand/make_assets.py, 1200 x 630).
 */

export const HOME_TITLE = "Medigify | Pakistan's Smartest Medical Question Bank";
export const HOME_DESCRIPTION =
  '10,000+ UHS past paper MCQs with explanations, flashcards and timed mock tests. Practise anywhere, even offline. Built for Pakistani medical students.';

/** The Medigify logo, ice on graphite: the same picture for every page. */
export const SHARE_IMAGE = '/brand/og-image.png';

export function pageMeta({
  title,
  description,
  path,
  image = SHARE_IMAGE,
}: {
  /** Page name, e.g. "Pricing" (the layout adds "| Medigify"). Omit for the homepage. */
  title?: string;
  description: string;
  /** Path on medigify.com, e.g. "/pricing". */
  path: string;
  image?: string;
}): Metadata {
  const fullTitle = title ? `${title} | Medigify` : HOME_TITLE;
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'en_PK',
      siteName: 'Medigify',
      url: path,
      title: fullTitle,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: 'Medigify logo' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [image],
    },
  };
}
