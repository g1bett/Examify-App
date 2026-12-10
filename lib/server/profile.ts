import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Profile } from '@/types/examify';

/**
 * Ensures a row exists in `public.profiles` for an authenticated `auth.users` account.
 * Covers accounts created before the `on_auth_user_created` trigger was installed
 * (or if the trigger was skipped) by inserting the default 2-credit profile idempotently.
 */
export async function ensureUserProfile(
  admin: SupabaseClient,
  user: User
): Promise<{ profile: Profile | null; error: string | null }> {
  const { data: existing, error: selectError } = await admin
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle<Profile>();

  if (selectError) {
    console.error(
      `[profile] select failed (${selectError.code ?? 'DB_ERROR'}): ${selectError.message}`
    );
    const hint =
      selectError.code === 'PGRST205' || selectError.code === '42P01'
        ? 'Tabel public.profiles belum ada. Jalankan isi file supabase/schema.sql di Supabase SQL Editor terlebih dahulu.'
        : `Gagal membaca profil pengguna (${selectError.code ?? 'DB_ERROR'}): ${selectError.message}`;
    return {
      profile: null,
      error: hint,
    };
  }

  const metadataAvatar =
    typeof user.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : typeof user.user_metadata?.picture === 'string'
        ? user.user_metadata.picture
        : null;

  const metadataFullName =
    typeof user.user_metadata?.full_name === 'string' &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === 'string' &&
          user.user_metadata.name.trim()
        ? user.user_metadata.name.trim()
        : '';

  if (existing) {
    return {
      profile: {
        ...existing,
        full_name: existing.full_name?.trim() || metadataFullName || null,
        avatar_url: existing.avatar_url ?? metadataAvatar,
      },
      error: null,
    };
  }

  const fullName = metadataFullName;

  const { error: upsertError } = await admin.from('profiles').upsert(
    {
      id: user.id,
      email: user.email ?? '',
      full_name: fullName,
      credits: 2,
    },
    { onConflict: 'id', ignoreDuplicates: true }
  );

  if (upsertError) {
    console.error('[profile] auto-provision failed:', upsertError);
    return {
      profile: null,
      error: `Gagal membuat profil pengguna (${upsertError.code ?? 'DB_ERROR'}).`,
    };
  }

  const { data: created, error: refetchError } = await admin
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle<Profile>();

  if (refetchError || !created) {
    console.error('[profile] refetch after provision failed:', refetchError);
    return { profile: null, error: 'Profil pengguna tidak ditemukan.' };
  }

  return { profile: created, error: null };
}
