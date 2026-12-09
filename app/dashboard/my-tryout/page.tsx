import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getCachedUser } from '@/lib/server/auth';
import { MyTryoutClient } from '@/components/dashboard/MyTryoutClient';
import type { Attempt, Tryout, TryoutWithMeta } from '@/types/examify';

export default async function MyTryoutPage() {
  const user = await getCachedUser();

  if (!user) {
    redirect('/login');
  }

  const supabase = await createClient();

  // Execute all 3 queries in a single parallel round-trip instead of a waterfall.
  const [{ data: tryoutRows }, { data: shareRows }, { data: attemptRows }] =
    await Promise.all([
      supabase
        .from('tryouts')
        .select('id, user_id, title, share_code, max_shared_users, questions, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase.from('tryout_shares').select('tryout_id'),
      supabase
        .from('attempts')
        .select(
          'id, tryout_id, user_id, score_percentage, correct_count, total_questions, created_at'
        )
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
    ]);

  const tryouts = (tryoutRows ?? []) as Tryout[];
  const ownTryoutIds = new Set(tryouts.map((t) => t.id));

  const shareCountByTryout = new Map<string, number>();
  for (const row of (shareRows ?? []) as { tryout_id: string }[]) {
    if (!ownTryoutIds.has(row.tryout_id)) continue;
    shareCountByTryout.set(
      row.tryout_id,
      (shareCountByTryout.get(row.tryout_id) ?? 0) + 1
    );
  }

  const attemptsByTryout = new Map<string, Attempt[]>();
  for (const attempt of (attemptRows ?? []) as Attempt[]) {
    if (!ownTryoutIds.has(attempt.tryout_id)) continue;
    const list = attemptsByTryout.get(attempt.tryout_id) ?? [];
    list.push(attempt);
    attemptsByTryout.set(attempt.tryout_id, list);
  }

  // Strip full `questions` JSONB array before serializing RSC -> Client.
  const hydratedTryouts: TryoutWithMeta[] = tryouts.map(
    ({ questions, ...rest }) => ({
      ...rest,
      questionCount: Array.isArray(questions) ? questions.length : 0,
      sharedCount: shareCountByTryout.get(rest.id) ?? 0,
      attempts: attemptsByTryout.get(rest.id) ?? [],
    })
  );

  return <MyTryoutClient initialTryouts={hydratedTryouts} />;
}
