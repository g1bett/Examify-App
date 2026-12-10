import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/utils/supabase/server';

function getSafeNextPath(rawNext: string | null): string {
  if (rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//')) {
    return rawNext;
  }
  return '/dashboard/home';
}

function getRedirectBaseUrl(request: NextRequest, origin: string): string {
  const forwardedHost = request.headers.get('x-forwarded-host');
  const isLocalEnv = process.env.NODE_ENV === 'development';

  if (!isLocalEnv && forwardedHost) {
    const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';
    return `${forwardedProto}://${forwardedHost}`;
  }
  return origin;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const oauthError = searchParams.get('error');
  const nextPath = getSafeNextPath(searchParams.get('next'));
  const baseUrl = getRedirectBaseUrl(request, origin);

  if (oauthError || !code) {
    const loginUrl = new URL('/login', baseUrl);
    loginUrl.searchParams.set('error', 'oauth_failed');
    return NextResponse.redirect(loginUrl);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error('[auth/callback] exchangeCodeForSession failed:', error.message);
    const loginUrl = new URL('/login', baseUrl);
    loginUrl.searchParams.set('error', 'oauth_failed');
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.redirect(new URL(nextPath, baseUrl));
}
