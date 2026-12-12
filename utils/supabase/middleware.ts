import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { verifySupabaseClientUser } from '@/lib/server/auth';

function clearSupabaseCookies(
  request: NextRequest,
  response: NextResponse
): NextResponse {
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith('sb-')) {
      response.cookies.delete(cookie.name);
    }
  }
  return response;
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isProtectedRoute =
    pathname.startsWith('/dashboard') || pathname.startsWith('/tryout');
  const isAuthOrLandingRoute =
    pathname === '/' || pathname === '/login' || pathname === '/register';

  const allCookies = request.cookies.getAll();
  const hasAuthCookies = allCookies.some((cookie) =>
    cookie.name.startsWith('sb-')
  );

  // Fast 0ms path: skip instantiating Supabase or making any network call when no auth cookie exists.
  if (!hasAuthCookies) {
    if (isProtectedRoute) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('next', pathname);
      return NextResponse.redirect(url);
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // On /, /login, and /register, verify the JWT cryptographically so authenticated users
  // redirect straight to /dashboard/home (keeping / static) and revoked cookies get cleared
  // cleanly without causing a redirect loop from protected pages.
  if (isAuthOrLandingRoute) {
    const { user } = await verifySupabaseClientUser(supabase);
    if (user) {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard/home';
      url.searchParams.delete('next');
      url.searchParams.delete('error');
      const redirectResponse = NextResponse.redirect(url);
      // Preserve any refreshed session cookies emitted during verification.
      for (const cookie of supabaseResponse.cookies.getAll()) {
        redirectResponse.cookies.set(cookie);
      }
      return redirectResponse;
    }

    // Cookies existed on / or /login or /register, but token is invalid/revoked -> clean them up.
    return clearSupabaseCookies(request, supabaseResponse);
  }

  // On protected routes (/dashboard/*, /tryout/*), refresh the session ONLY if expired (0ms when valid)
  // and let Server Components perform the single cryptographic verification via getCachedUser().
  // This eliminates the duplicate Middleware -> RSC network waterfall on every page navigation.
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  const isStaleRefreshToken =
    sessionError?.code === 'refresh_token_not_found' ||
    sessionError?.code === 'invalid_refresh_token';

  if (!session && isProtectedRoute) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', pathname);
    return clearSupabaseCookies(request, NextResponse.redirect(url));
  }

  if (isStaleRefreshToken) {
    return clearSupabaseCookies(request, supabaseResponse);
  }

  return supabaseResponse;
}
