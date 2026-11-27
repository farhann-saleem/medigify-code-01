import { type NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';

// Pages that need a logged-in user.
const PROTECTED_ROUTES = ['/dashboard', '/profile', '/flashcards', '/test/result', '/test/history', '/welcome'];

/**
 * Runs ONLY on the paths in `config.matcher` below (protected pages + "/").
 * Marketing pages, API routes, manifest, service worker and static files skip it.
 */
export default async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getClaims verifies the JWT (locally when the project uses asymmetric keys)
  // and refreshes the session cookie when needed.
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = !!data?.claims?.sub;

  const { pathname } = request.nextUrl;

  // Logged-in users skip the landing page — unless they asked for it
  // (the Medigify logo inside the app links to /?landing).
  if (pathname === '/' && isLoggedIn && !request.nextUrl.searchParams.has('landing')) {
    return redirectWithCookies(new URL('/dashboard', request.url), response);
  }

  // Already signed in: the login page has nothing to do.
  if (pathname === '/login' && isLoggedIn) {
    return redirectWithCookies(new URL('/dashboard', request.url), response);
  }

  const isProtected = PROTECTED_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  if (isProtected && !isLoggedIn) {
    const url = new URL('/login', request.url);
    url.searchParams.set('redirectedFrom', pathname);
    return redirectWithCookies(url, response);
  }

  return response;
}

/** Redirect while keeping any refreshed auth cookies. */
function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((c) => redirect.cookies.set(c));
  return redirect;
}

export const config = {
  matcher: ['/', '/login', '/welcome', '/dashboard/:path*', '/profile/:path*', '/flashcards/:path*', '/test/result/:path*', '/test/history'],
};
