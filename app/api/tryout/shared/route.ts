import { NextResponse, type NextRequest } from 'next/server';
import type { Question } from '@/types/examify';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  getAuthenticatedUser,
  isRecord,
  jsonError,
  readJsonBody,
} from '@/lib/server/http';
import { normalizeShareCode } from '@/lib/server/share-code';
import { ensureUserProfile } from '@/lib/server/profile';

export const runtime = 'nodejs';

interface SharedTryoutRow {
  id: string;
  user_id: string;
  title: string;
  share_code: string;
  max_shared_users: number;
  questions: Question[];
  created_at: string;
}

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

  // 3. Server-side share_code lookup (no public RLS SELECT on tryouts)
  const { data: tryout, error: lookupError } = await admin
    .from('tryouts')
    .select('id, user_id, title, share_code, max_shared_users, questions, created_at')
    .eq('share_code', shareCode)
    .maybeSingle<SharedTryoutRow>();

  if (lookupError) {
    console.error('[shared] lookup failed:', lookupError);
    return jsonError('Gagal mencari tryout. Silakan coba lagi.', 500);
  }
  if (!tryout) {
    return jsonError('Kode tryout tidak ditemukan.', 404);
  }

  const isOwner = tryout.user_id === user.id;

  // 4. Enforce max_shared_users for non-owners via tryout_shares
  if (!isOwner) {
    await ensureUserProfile(admin, user);
    const { data: existingShare, error: existingError } = await admin
      .from('tryout_shares')
      .select('id')
      .eq('tryout_id', tryout.id)
      .eq('user_id', user.id)
      .maybeSingle<{ id: string }>();

    if (existingError) {
      console.error('[shared] share lookup failed:', existingError);
      return jsonError('Gagal memverifikasi akses tryout.', 500);
    }

    if (!existingShare) {
      const { count, error: countError } = await admin
        .from('tryout_shares')
        .select('id', { count: 'exact', head: true })
        .eq('tryout_id', tryout.id);

      if (countError) {
        console.error('[shared] count failed:', countError);
        return jsonError('Gagal memverifikasi kapasitas tryout.', 500);
      }
      if ((count ?? 0) >= tryout.max_shared_users) {
        return capacityFullError(tryout.max_shared_users);
      }

      const { data: inserted, error: insertError } = await admin
        .from('tryout_shares')
        .insert({ tryout_id: tryout.id, user_id: user.id })
        .select('id')
        .single<{ id: string }>();

      if (insertError && insertError.code !== '23505') {
        // 23505 = this user already claimed a slot concurrently -> fine.
        console.error('[shared] insert share failed:', insertError);
        return jsonError('Gagal menyimpan akses tryout.', 500);
      }

      // Race guard: if concurrent claims overshot the limit, only the earliest
      // `max_shared_users` rows keep their slot; later ones roll back.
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
        } else if (!allowedRows.some((row) => row.id === inserted.id)) {
          await admin.from('tryout_shares').delete().eq('id', inserted.id);
          return capacityFullError(tryout.max_shared_users);
        }
      }
    }
  }

  // 5. Usage count for display
  const { count: sharedCount } = await admin
    .from('tryout_shares')
    .select('id', { count: 'exact', head: true })
    .eq('tryout_id', tryout.id);

  // Metadata only — questions/answers are loaded later by the CBT page
  // (allowed by RLS because the user now has a tryout_shares row).
  return NextResponse.json({
    id: tryout.id,
    title: tryout.title,
    share_code: tryout.share_code,
    questionCount: Array.isArray(tryout.questions) ? tryout.questions.length : 0,
    max_shared_users: tryout.max_shared_users,
    sharedCount: sharedCount ?? 0,
    created_at: tryout.created_at,
    isOwner,
  });
}
