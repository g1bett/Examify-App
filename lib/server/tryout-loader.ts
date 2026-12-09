import { createClient } from '@/utils/supabase/server';
import { getCachedUser } from '@/lib/server/auth';
import { UUID_REGEX } from '@/lib/server/http';
import type { Tryout } from '@/types/examify';

export interface AccessibleTryoutResult {
  tryout: Tryout;
  isOwner: boolean;
}

/**
 * Loads a tryout for the currently authenticated user using RLS.
 * Allowed for the owner or any user who already has a `tryout_shares` row.
 */
export async function loadAccessibleTryout(
  tryoutId: string
): Promise<{ userId: string | null; data: AccessibleTryoutResult | null }> {
  const user = await getCachedUser();

  if (!user) {
    return { userId: null, data: null };
  }

  if (!UUID_REGEX.test(tryoutId)) {
    return { userId: user.id, data: null };
  }

  const supabase = await createClient();

  const { data: tryout, error } = await supabase
    .from('tryouts')
    .select('id, user_id, title, share_code, max_shared_users, questions, created_at')
    .eq('id', tryoutId)
    .maybeSingle<Tryout>();

  if (error || !tryout) {
    return { userId: user.id, data: null };
  }

  return {
    userId: user.id,
    data: {
      tryout,
      isOwner: tryout.user_id === user.id,
    },
  };
}
