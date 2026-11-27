import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Private, login-only pages: nothing useful for search.
      disallow: ['/dashboard', '/practice', '/test', '/flashcards', '/profile', '/welcome', '/payment', '/api/'],
    },
    sitemap: 'https://medigify.com/sitemap.xml',
  };
}
