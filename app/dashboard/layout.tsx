import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { getCachedUser } from '@/lib/server/auth';
import { ensureUserProfile } from '@/lib/server/profile';
import { DashboardShell } from '@/components/dashboard/DashboardShell';
import type { Profile } from '@/types/examify';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCachedUser();

  if (!user) {
    redirect('/login');
  }

  const supabase = await createClient();

  let { data: profileData } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle<Profile>();

  if (!profileData) {
    try {
      const admin = createAdminClient();
      const ensured = await ensureUserProfile(admin, user);
      if (ensured.profile) {
        profileData = ensured.profile;
      }
    } catch (error) {
      console.error('[dashboard/layout] ensureUserProfile failed:', error);
    }
  }

  const metadataAvatar =
    typeof user.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : null;

  const profile: Profile = profileData
    ? {
        ...profileData,
        avatar_url: profileData.avatar_url ?? metadataAvatar,
      }
    : {
        id: user.id,
        email: user.email ?? '',
        full_name:
          typeof user.user_metadata?.full_name === 'string'
            ? user.user_metadata.full_name
            : null,
        avatar_url: metadataAvatar,
        credits: 2,
        created_at: user.created_at,
      };

  return <DashboardShell initialProfile={profile}>{children}</DashboardShell>;
}
