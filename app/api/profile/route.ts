import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import {
  getAuthenticatedUser,
  isRecord,
  jsonError,
  readJsonBody,
} from '@/lib/server/http';
import { ensureUserProfile } from '@/lib/server/profile';

export const runtime = 'nodejs';

export async function PATCH(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return jsonError('Sesi tidak valid. Silakan login kembali.', 401);
  }

  const body = await readJsonBody(request);
  if (!isRecord(body) || typeof body.full_name !== 'string') {
    return jsonError('Nama tidak valid.', 400);
  }

  const trimmedName = body.full_name.trim();
  if (trimmedName.length < 1) {
    return jsonError('Nama tidak boleh kosong.', 400);
  }
  if (trimmedName.length > 80) {
    return jsonError('Nama maksimal 80 karakter.', 400);
  }

  const admin = createAdminClient();
  const { profile, error: profileError } = await ensureUserProfile(admin, user);
  if (profileError || !profile) {
    return jsonError(profileError || 'Profil pengguna tidak ditemukan.', 500);
  }

  const { error: updateError } = await admin
    .from('profiles')
    .update({ full_name: trimmedName })
    .eq('id', user.id);

  if (updateError) {
    console.error('[api/profile] update failed:', updateError);
    return jsonError('Gagal memperbarui nama profil.', 500);
  }

  // Keep auth user_metadata in sync (best-effort)
  await admin.auth.admin
    .updateUserById(user.id, {
      user_metadata: {
        ...user.user_metadata,
        full_name: trimmedName,
      },
    })
    .catch((err) => {
      console.warn('[api/profile] auth metadata sync failed:', err);
    });

  return NextResponse.json({
    profile: {
      ...profile,
      full_name: trimmedName,
    },
  });
}
