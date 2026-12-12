import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  getAuthenticatedUser,
  isRecord,
  jsonError,
  readJsonBody,
} from '@/lib/server/http';
import { normalizeShareCode } from '@/lib/server/share-code';
import { ensureUserProfile } from '@/lib/server/profile';
import { fetchTryoutMetaByShareCode } from '@/lib/server/tryout-summary';

export const runtime = 'nodejs';

function capacityFullError(maxSharedUsers: number) {
  return jsonError(
    `Kuota akses untuk tryout ini sudah penuh (maksimal ${maxSharedUsers} orang). Minta pemilik tryout menambah kapasitas share.`,
    403,
    { maxSharedUsers }
  );
}

export async function POST(request: NextRequest) {
  // 1. Auth
  const user = await getAuthenticatedUser();
  if (!user) {
    return jsonError('Sesi tidak valid. Silakan login kembali.', 401);
  }

  // 2. Validate input
  const body = await readJsonBody(request);
  const shareCode = normalizeShareCode(isRecord(body) ? body.shareCode : null);
  if (!shareCode) {
    return jsonError('Kode tryout harus 6 karakter huruf/angka.', 400);
  }

  const admin = createAdminClient();

  // 3. Server-side share_code lookup without transferring full `questions` JSONB
  const { tryout, error: lookupError } =
    await fetchTryoutMetaByShareCode(shareCode);

  if (lookupError) {
    console.error('[shared] lookup failed:', lookupError);
    return jsonError('Gagal mencari tryout. Silakan coba lagi.', 500);
  }
  if (!tryout) {
    return jsonError('Kode tryout tidak ditemukan.', 404);
  }

  const isOwner = tryout.user_id === user.id;

  if (isOwner) {
    const { count: sharedCount } = await admin
      .from('tryout_shares')
      .select('id', { count: 'exact', head: true })
      .eq('tryout_id', tryout.id);

    return NextResponse.json({
      id: tryout.id,
      title: tryout.title,
      share_code: tryout.share_code,
      questionCount: tryout.questionCount,
      max_shared_users: tryout.max_shared_users,
      sharedCount: sharedCount ?? 0,
      created_at: tryout.created_at,
      isOwner: true,
    });
  }

  // 4. Non-owner: ensure profile, check existing share, and count current shares in PARALLEL
  const [
    ,
    { data: existingShare, error: existingError },
    { count: initialCount, error: countError },
  ] = await Promise.all([
    ensureUserProfile(admin, user),
    admin
      .from('tryout_shares')
      .select('id')
      .eq('tryout_id', tryout.id)
      .eq('user_id', user.id)
      .maybeSingle<{ id: string }>(),
    admin
      .from('tryout_shares')
      .select('id', { count: 'exact', head: true })
      .eq('tryout_id', tryout.id),
  ]);

  if (existingError) {
    console.error('[shared] share lookup failed:', existingError);
    return jsonError('Gagal memverifikasi akses tryout.', 500);
  }
  if (countError) {
    console.error('[shared] count failed:', countError);
    return jsonError('Gagal memverifikasi kapasitas tryout.', 500);
  }

  let finalSharedCount = initialCount ?? 0;

  if (!existingShare) {
    if (finalSharedCount >= tryout.max_shared_users) {
      return capacityFullError(tryout.max_shared_users);
    }

    const { data: inserted, error: insertError } = await admin
      .from('tryout_shares')
      .insert({ tryout_id: tryout.id, user_id: user.id })
      .select('id')
      .single<{ id: string }>();

    if (insertError && insertError.code !== '23505') {
      console.error('[shared] insert share failed:', insertError);
      return jsonError('Gagal menyimpan akses tryout.', 500);
    }

    if (inserted) {
      const { data: allowedRows, error: allowedError } = await admin
        .from('tryout_shares')
        .select('id')
        .eq('tryout_id', tryout.id)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .limit(tryout.max_shared_users);

      if (allowedError) {
        console.error('[shared] race-guard check failed:', allowedError);
        finalSharedCount += 1;
      } else if (!allowedRows.some((row) => row.id === inserted.id)) {
        await admin.from('tryout_shares').delete().eq('id', inserted.id);
        return capacityFullError(tryout.max_shared_users);
      } else {
        finalSharedCount = allowedRows.length;
      }
    }
  }

  return NextResponse.json({
    id: tryout.id,
    title: tryout.title,
    share_code: tryout.share_code,
    questionCount: tryout.questionCount,
    max_shared_users: tryout.max_shared_users,
    sharedCount: finalSharedCount,
    created_at: tryout.created_at,
    isOwner: false,
  });
}
