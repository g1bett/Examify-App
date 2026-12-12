import { cache } from 'react';
import { cookies } from 'next/headers';
import type {
  AuthError,
  JWK,
  JwtPayload,
  SupabaseClient,
  User,
} from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/server';

const JWKS_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

let cachedJwksKeys: JWK[] | null = null;
let cachedJwksAt = 0;
let inFlightJwksPromise: Promise<JWK[] | null> | null = null;

function decodeJwtHeader(
  token: string
): { alg?: string; kid?: string } | null {
  const dotIndex = token.indexOf('.');
  if (dotIndex <= 0) return null;
  try {
    const raw = Buffer.from(token.slice(0, dotIndex), 'base64url').toString(
      'utf8'
    );
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null) {
      return parsed as { alg?: string; kid?: string };
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchProjectJwks(): Promise<JWK[] | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl) return null;

  try {
    const endpoint = `${supabaseUrl.replace(/\/$/, '')}/auth/v1/.well-known/jwks.json`;
    const res = await fetch(endpoint, {
      headers: anonKey ? { apikey: anonKey } : undefined,
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 900 },
    });
    if (!res.ok) return null;

    const data: unknown = await res.json();
    if (
      typeof data === 'object' &&
      data !== null &&
      Array.isArray((data as { keys?: unknown }).keys)
    ) {
      const keys = (data as { keys: JWK[] }).keys;
      cachedJwksKeys = keys;
      cachedJwksAt = Date.now();
      return keys;
    }
    return null;
  } catch {
    return null;
  }
}

async function getCachedJwksForKid(
  kid: string
): Promise<{ keys: JWK[] } | undefined> {
  const now = Date.now();
  if (
    cachedJwksKeys &&
    now - cachedJwksAt < JWKS_CACHE_TTL_MS &&
    (cachedJwksKeys.length === 0 ||
      cachedJwksKeys.some((key) => key.kid === kid))
  ) {
    return cachedJwksKeys.length > 0 ? { keys: cachedJwksKeys } : undefined;
  }

  if (!inFlightJwksPromise) {
    inFlightJwksPromise = fetchProjectJwks().finally(() => {
      inFlightJwksPromise = null;
    });
  }

  const keys = await inFlightJwksPromise;
  return keys && keys.length > 0 ? { keys } : undefined;
}

function claimsToUser(claims: JwtPayload): User {
  const aud = Array.isArray(claims.aud)
    ? claims.aud[0] ?? 'authenticated'
    : claims.aud ?? 'authenticated';

  return {
    id: claims.sub,
    aud,
    role: claims.role ?? 'authenticated',
    email: claims.email ?? '',
    phone: claims.phone ?? '',
    app_metadata: claims.app_metadata ?? {},
    user_metadata: claims.user_metadata ?? {},
    created_at: new Date(
      (typeof claims.iat === 'number'
        ? claims.iat
        : Math.floor(Date.now() / 1000)) * 1000
    ).toISOString(),
  };
}

/**
 * Cryptographically verifies the active Supabase session.
 * - Asymmetric JWT projects (ES256/RS256): verifies locally via WebCrypto + module-cached JWKS (<1ms, 0 network hops).
 * - Legacy symmetric JWT projects (HS256): safely falls back to Supabase Auth server verification without wasting a JWKS request.
 */
export async function verifySupabaseClientUser(
  supabase: SupabaseClient
): Promise<{ user: User | null; error: AuthError | null }> {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    return { user: null, error: sessionError };
  }

  const token = session.access_token;
  const header = decodeJwtHeader(token);

  // Only fetch/supply JWKS when the token uses an asymmetric signing key with a kid.
  const jwks =
    header?.alg && !header.alg.startsWith('HS') && header.kid
      ? await getCachedJwksForKid(header.kid)
      : undefined;

  const { data, error } = await supabase.auth.getClaims(
    token,
    jwks ? { jwks } : undefined
  );

  if (error || !data?.claims?.sub) {
    return { user: null, error };
  }

  return { user: claimsToUser(data.claims), error: null };
}

/**
 * Verifies the request's Supabase user from Next.js cookies.
 * Short-circuits in 0ms without instantiating Supabase when no `sb-*` cookie is present.
 */
export async function verifyRequestUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'));

  if (!hasAuthCookie) {
    return null;
  }

  const supabase = await createClient();
  const { user } = await verifySupabaseClientUser(supabase);
  return user;
}

/**
 * Request-scoped cached auth lookup for Server Components.
 * Prevents duplicate verification across layout + page renders.
 */
export const getCachedUser = cache(async (): Promise<User | null> => {
  return verifyRequestUser();
});
