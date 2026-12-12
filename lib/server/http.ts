import { NextResponse } from 'next/server';
import type { User } from '@supabase/supabase-js';
import { verifyRequestUser } from '@/lib/server/auth';

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Consistent JSON error response: `{ error, ...extra }`. */
export function jsonError(
  message: string,
  status: number,
  extra?: Record<string, unknown>
) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

/** Verifies the Supabase session from cookies (cryptographically validated via getClaims/getUser). */
export async function getAuthenticatedUser(): Promise<User | null> {
  return verifyRequestUser();
}

/** Parses a JSON body without throwing. Returns `null` for invalid JSON. */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
