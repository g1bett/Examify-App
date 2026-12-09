import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { MyTryoutClient } from '@/components/dashboard/MyTryoutClient';
import type { Attempt, Tryout, TryoutWithMeta } from '@/types/examify';

export default async function MyTryoutPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: tryoutRows } = await supabase
    .from('tryouts')
    .select('id, user_id, title, share_code, max_shared_users, questions, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  const tryouts = (tryoutRows ?? []) as Tryout[];
  const tryoutIds = tryouts.map((t) => t.id);

  const shareCountByTryout = new Map<string, number>();
  const attemptsByTryout = new Map<string, Attempt[]>();

  if (tryoutIds.length > 0) {
    const [{ data: shareRows }, { data: attemptRows }] = await Promise.all([
      supabase
        .from('tryout_shares')
        .select('tryout_id')
        .in('tryout_id', tryoutIds),
      supabase
        .from('attempts')
        .select('id, tryout_id, user_id, score_percentage, correct_count, total_questions, created_at')
        .eq('user_id', user.id)
        .in('tryout_id', tryoutIds)
        .order('created_at', { ascending: false }),
    ]);

    for (const row of (shareRows ?? []) as { tryout_id: string }[]) {
      shareCountByTryout.set(
        row.tryout_id,
        (shareCountByTryout.get(row.tryout_id) ?? 0) + 1
      );
    }

    for (const attempt of (attemptRows ?? []) as Attempt[]) {
      const list = attemptsByTryout.get(attempt.tryout_id) ?? [];
      list.push(attempt);
      attemptsByTryout.set(attempt.tryout_id, list);
    }
  }

  const hydratedTryouts: TryoutWithMeta[] = tryouts.map((tryout) => ({
    ...tryout,
    sharedCount: shareCountByTryout.get(tryout.id) ?? 0,
    attempts: attemptsByTryout.get(tryout.id) ?? [],
  }));

  return <MyTryoutClient initialTryouts={hydratedTryouts} />;
}
