import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getCachedUser } from '@/lib/server/auth';
import { SharedTryoutClient } from '@/components/dashboard/SharedTryoutClient';
import type { Question } from '@/types/examify';

interface SharedRow {
  tryout_id: string;
  created_at: string;
}

interface TryoutRow {
  id: string;
  title: string;
  share_code: string;
  questions: Question[];
}

export default async function SharedTryoutPage() {
  const user = await getCachedUser();

  if (!user) {
    redirect('/login');
  }

  const supabase = await createClient();

  const { data: shareRows } = await supabase
    .from('tryout_shares')
    .select('tryout_id, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(5);

  const shares = (shareRows ?? []) as SharedRow[];
  const tryoutIds = shares.map((s) => s.tryout_id);

  let recentShared: {
    id: string;
    title: string;
    share_code: string;
    questionCount: number;
    accessedAt: string;
  }[] = [];

  if (tryoutIds.length > 0) {
    const { data: tryoutRows } = await supabase
      .from('tryouts')
      .select('id, title, share_code, questions')
      .in('id', tryoutIds);

    const byId = new Map<string, TryoutRow>();
    for (const row of (tryoutRows ?? []) as TryoutRow[]) {
      byId.set(row.id, row);
    }

    recentShared = shares
      .map((share) => {
        const tryout = byId.get(share.tryout_id);
        if (!tryout) return null;
        return {
          id: tryout.id,
          title: tryout.title,
          share_code: tryout.share_code,
          questionCount: Array.isArray(tryout.questions)
            ? tryout.questions.length
            : 0,
          accessedAt: share.created_at,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }

  return <SharedTryoutClient recentShared={recentShared} />;
}
