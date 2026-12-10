import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { getAuthenticatedUser, jsonError } from '@/lib/server/http';
import { ensureUserProfile } from '@/lib/server/profile';
import {
  deleteUserAvatarByUrl,
  uploadUserAvatar,
} from '@/lib/server/storage';

export const runtime = 'nodejs';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return jsonError('Sesi tidak valid. Silakan login kembali.', 401);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError('Format unggahan tidak valid.', 400);
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return jsonError('File foto profil belum dipilih.', 400);
  }

  if (file.size <= 0) {
    return jsonError('File foto kosong.', 400);
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return jsonError('Ukuran foto maksimal 2 MB.', 400);
  }

  const mimeType = (file.type || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return jsonError(
      'Format foto tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.',
      400
    );
  }

  const admin = createAdminClient();
  const { profile, error: profileError } = await ensureUserProfile(admin, user);
  if (profileError || !profile) {
    return jsonError(profileError || 'Profil pengguna tidak ditemukan.', 500);
  }

  const oldAvatarUrl = profile.avatar_url ?? null;

  let avatarUrl: string;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    avatarUrl = await uploadUserAvatar(admin, user.id, buffer, mimeType);
  } catch (err) {
    console.error('[api/profile/avatar] upload failed:', err);
    return jsonError('Gagal mengunggah foto profil. Silakan coba lagi.', 500);
  }

  // Update public.profiles.avatar_url (gracefully handle if migration not yet run)
  const { error: dbUpdateError } = await admin
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', user.id);

  if (dbUpdateError && dbUpdateError.code !== '42703' && dbUpdateError.code !== 'PGRST204') {
    console.error('[api/profile/avatar] db update failed:', dbUpdateError);
    return jsonError('Gagal menyimpan URL foto profil.', 500);
  }

  // Sync to auth user_metadata so avatar persists even before column migration
  await admin.auth.admin
    .updateUserById(user.id, {
      user_metadata: {
        ...user.user_metadata,
        avatar_url: avatarUrl,
      },
    })
    .catch((err) => {
      console.warn('[api/profile/avatar] auth metadata sync failed:', err);
    });

  // Clean up previous avatar file (best-effort)
  if (oldAvatarUrl && oldAvatarUrl !== avatarUrl) {
    await deleteUserAvatarByUrl(admin, oldAvatarUrl);
  }

  return NextResponse.json({
    avatarUrl,
    profile: {
      ...profile,
      avatar_url: avatarUrl,
    },
  });
}

export async function DELETE() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return jsonError('Sesi tidak valid. Silakan login kembali.', 401);
  }

  const admin = createAdminClient();
  const { profile, error: profileError } = await ensureUserProfile(admin, user);
  if (profileError || !profile) {
    return jsonError(profileError || 'Profil pengguna tidak ditemukan.', 500);
  }

  const oldAvatarUrl = profile.avatar_url ?? null;

  const { error: dbUpdateError } = await admin
    .from('profiles')
    .update({ avatar_url: null })
    .eq('id', user.id);

  if (dbUpdateError && dbUpdateError.code !== '42703' && dbUpdateError.code !== 'PGRST204') {
    console.error('[api/profile/avatar] delete db update failed:', dbUpdateError);
    return jsonError('Gagal menghapus foto profil.', 500);
  }

  await admin.auth.admin
    .updateUserById(user.id, {
      user_metadata: {
        ...user.user_metadata,
        avatar_url: null,
      },
    })
    .catch((err) => {
      console.warn('[api/profile/avatar] auth metadata sync failed:', err);
    });

  if (oldAvatarUrl) {
    await deleteUserAvatarByUrl(admin, oldAvatarUrl);
  }

  return NextResponse.json({
    avatarUrl: null,
    profile: {
      ...profile,
      avatar_url: null,
    },
  });
}
