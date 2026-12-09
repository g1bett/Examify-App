import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  UUID_REGEX,
  getAuthenticatedUser,
  isRecord,
  jsonError,
  readJsonBody,
} from '@/lib/server/http';
import { ensureUserProfile } from '@/lib/server/profile';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return jsonError('Sesi tidak valid. Silakan login kembali.', 401);
  }

  const body = await readJsonBody(request);
  const tryoutId = isRecord(body) ? body.tryoutId : null;
  if (typeof tryoutId !== 'string' || !UUID_REGEX.test(tryoutId)) {
    return jsonError('tryoutId tidak valid.', 400);
  }

  const admin = createAdminClient();
  await ensureUserProfile(admin, user);

  // Single atomic transaction: verify owner -> spend 1 credit -> +10 capacity.
  const { data: maxSharedUsers, error } = await admin.rpc(
    'expand_tryout_share_capacity',
    { p_user_id: user.id, p_tryout_id: tryoutId }
  );

  if (error) {
    const message = error.message ?? '';
    if (message.includes('INSUFFICIENT_CREDITS')) {
      return jsonError('Kuota tidak cukup. Silakan beli kuota terlebih dahulu.', 402);
    }
    if (message.includes('TRYOUT_NOT_FOUND_OR_FORBIDDEN')) {
      return jsonError('Anda bukan pemilik tryout ini.', 403);
    }
    console.error('[expand-share] RPC failed:', error);
    return jsonError('Gagal menambah kapasitas share. Silakan coba lagi.', 500);
  }

  const { data: profile } = await admin
    .from('profiles')
    .select('credits')
    .eq('id', user.id)
    .single<{ credits: number }>();

  return NextResponse.json({
    maxSharedUsers: Number(maxSharedUsers),
    remainingCredits: profile?.credits ?? 0,
  });
}
