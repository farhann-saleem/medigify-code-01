import { type NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { safeNext } from '@/lib/next-path';

// Pages that need a logged-in user. Practice + tests too: guests must log in
// before their 5 free MCQs per subject.
const PROTECTED_ROUTES = ['/dashboard', '/profile', '/flashcards', '/practice', '/test', '/welcome'];

/**
 * Runs ONLY on the paths in `config.matcher` below (app pages, login, "/").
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
  const claims = data?.claims;
  const isLoggedIn = !!claims?.sub;
  // Set once the user has given their phone number on /welcome (see that page).
  const onboarded = (claims?.user_metadata as { onboarded?: boolean } | undefined)?.onboarded === true;

  const { pathname, search, searchParams } = request.nextUrl;
  const go = (path: string) => redirectWithCookies(new URL(path, request.url), response);

  // Logged-in users skip the landing page — unless they asked for it
  // (the Medigify logo inside the app links to /?landing).
  if (pathname === '/' && isLoggedIn && !searchParams.has('landing')) return go('/dashboard');

  // Already signed in: the login page has nothing to do.
  if (pathname === '/login' && isLoggedIn) return go(safeNext(searchParams.get('next')));

  const isProtected = PROTECTED_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  if (isProtected && !isLoggedIn) return go(`/login?next=${encodeURIComponent(pathname + search)}`);

  if (isLoggedIn && isProtected) {
    // Phone number first: every app page waits until /welcome is done.
    if (!onboarded && pathname !== '/welcome') return go(`/welcome?next=${encodeURIComponent(pathname + search)}`);
    if (onboarded && pathname === '/welcome') return go(safeNext(searchParams.get('next')));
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
  matcher: ['/', '/login', '/welcome', '/dashboard/:path*', '/profile/:path*', '/flashcards/:path*', '/practice/:path*', '/test/:path*'],
};
