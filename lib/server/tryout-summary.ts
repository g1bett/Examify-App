import type { PostgrestError } from '@supabase/supabase-js';
import { createAdminClient } from '@/utils/supabase/admin';
import type { Attempt, TryoutWithMeta } from '@/types/examify';

const COLUMN_PROBE_TTL_MS = 5 * 60 * 1000; // Re-probe every 5 min if migration wasn't applied yet

let questionCountSupported: boolean | null = null;
let questionCountCheckedAt = 0;

function shouldTryQuestionCountColumn(): boolean {
  if (questionCountSupported === true) return true;
  if (questionCountSupported === false) {
    return Date.now() - questionCountCheckedAt >= COLUMN_PROBE_TTL_MS;
  }
  return true;
}

function isMissingQuestionCountColumnError(
  error: PostgrestError | null
): boolean {
  if (!error) return false;
  if (error.code === '42703' || error.code === 'PGRST204') return true;
  return /question_count/i.test(error.message || '');
}

interface EmbeddedOwnerTryoutRow {
  id: string;
  user_id: string;
  title: string;
  share_code: string;
  max_shared_users: number;
  created_at: string;
  question_count?: number | null;
  questions?: unknown[] | null;
  tryout_shares?: { count: number }[] | null;
  attempts?: Attempt[] | null;
}

/**
 * Fetches all tryouts owned by `userId` together with share counts and the owner's
 * attempt history in a SINGLE PostgREST round-trip (eliminating the 3-query fan-out,
 * the unfiltered `tryout_shares` RLS full-table scan, and multi-MB `questions` JSONB transfer
 * when `question_count` is present).
 */
export async function fetchOwnerTryoutsWithMeta(
  userId: string
): Promise<TryoutWithMeta[]> {
  const admin = createAdminClient();

  const runQuery = async (useCountCol: boolean) => {
    const countOrQuestionsField = useCountCol ? 'question_count' : 'questions';
    return admin
      .from('tryouts')
      .select(
        `id, user_id, title, share_code, max_shared_users, ${countOrQuestionsField}, created_at, tryout_shares(count), attempts(id, tryout_id, user_id, score_percentage, correct_count, total_questions, created_at)`
      )
      .eq('user_id', userId)
      .eq('attempts.user_id', userId)
      .order('created_at', { ascending: false })
      .order('created_at', { referencedTable: 'attempts', ascending: false });
  };

  let rows: EmbeddedOwnerTryoutRow[] = [];

  if (shouldTryQuestionCountColumn()) {
    const { data, error } = await runQuery(true);
    if (!error && data) {
      questionCountSupported = true;
      questionCountCheckedAt = Date.now();
      rows = data as unknown as EmbeddedOwnerTryoutRow[];
    } else if (isMissingQuestionCountColumnError(error)) {
      questionCountSupported = false;
      questionCountCheckedAt = Date.now();
      const fallback = await runQuery(false);
      rows = (fallback.data ?? []) as unknown as EmbeddedOwnerTryoutRow[];
    } else {
      console.error('[tryout-summary] fetchOwnerTryoutsWithMeta failed:', error);
    }
  } else {
    const { data, error } = await runQuery(false);
    if (error) {
      console.error('[tryout-summary] fetchOwnerTryoutsWithMeta failed:', error);
    } else {
      rows = (data ?? []) as unknown as EmbeddedOwnerTryoutRow[];
    }
  }

  return rows.map((row) => {
    const questionCount =
      typeof row.question_count === 'number'
        ? row.question_count
        : Array.isArray(row.questions)
          ? row.questions.length
          : 0;

    const sharedCount =
      Array.isArray(row.tryout_shares) &&
      typeof row.tryout_shares[0]?.count === 'number'
        ? row.tryout_shares[0].count
        : 0;

    return {
      id: row.id,
      user_id: row.user_id,
      title: row.title,
      share_code: row.share_code,
      max_shared_users: row.max_shared_users,
      created_at: row.created_at,
      questionCount,
      sharedCount,
      attempts: Array.isArray(row.attempts) ? row.attempts : [],
    };
  });
}

export interface RecentSharedTryoutItem {
  id: string;
  title: string;
  share_code: string;
  questionCount: number;
  accessedAt: string;
}

interface EmbeddedTryoutMeta {
  id: string;
  title: string;
  share_code: string;
  question_count?: number | null;
  questions?: unknown[] | null;
}

interface EmbeddedRecentShareRow {
  tryout_id: string;
  created_at: string;
  tryouts: EmbeddedTryoutMeta | EmbeddedTryoutMeta[] | null;
}

/**
 * Fetches the 5 most recently accessed shared tryouts for `userId` in a SINGLE
 * joined PostgREST query instead of a 2-step sequential waterfall.
 */
export async function fetchRecentSharedTryouts(
  userId: string
): Promise<RecentSharedTryoutItem[]> {
  const admin = createAdminClient();

  const runQuery = async (useCountCol: boolean) => {
    const countOrQuestionsField = useCountCol ? 'question_count' : 'questions';
    return admin
      .from('tryout_shares')
      .select(
        `tryout_id, created_at, tryouts(id, title, share_code, ${countOrQuestionsField})`
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5);
  };

  let rows: EmbeddedRecentShareRow[] = [];

  if (shouldTryQuestionCountColumn()) {
    const { data, error } = await runQuery(true);
    if (!error && data) {
      questionCountSupported = true;
      questionCountCheckedAt = Date.now();
      rows = data as unknown as EmbeddedRecentShareRow[];
    } else if (isMissingQuestionCountColumnError(error)) {
      questionCountSupported = false;
      questionCountCheckedAt = Date.now();
      const fallback = await runQuery(false);
      rows = (fallback.data ?? []) as unknown as EmbeddedRecentShareRow[];
    } else {
      console.error('[tryout-summary] fetchRecentSharedTryouts failed:', error);
    }
  } else {
    const { data, error } = await runQuery(false);
    if (error) {
      console.error('[tryout-summary] fetchRecentSharedTryouts failed:', error);
    } else {
      rows = (data ?? []) as unknown as EmbeddedRecentShareRow[];
    }
  }

  const results: RecentSharedTryoutItem[] = [];
  for (const row of rows) {
    const tryout = Array.isArray(row.tryouts) ? row.tryouts[0] : row.tryouts;
    if (!tryout) continue;

    const questionCount =
      typeof tryout.question_count === 'number'
        ? tryout.question_count
        : Array.isArray(tryout.questions)
          ? tryout.questions.length
          : 0;

    results.push({
      id: tryout.id,
      title: tryout.title,
      share_code: tryout.share_code,
      questionCount,
      accessedAt: row.created_at,
    });
  }

  return results;
}

export interface ShareLookupTryoutMeta {
  id: string;
  user_id: string;
  title: string;
  share_code: string;
  max_shared_users: number;
  questionCount: number;
  created_at: string;
}

interface RawShareLookupRow {
  id: string;
  user_id: string;
  title: string;
  share_code: string;
  max_shared_users: number;
  question_count?: number | null;
  questions?: unknown[] | null;
  created_at: string;
}

/**
 * Looks up tryout metadata by 6-digit `share_code` without transferring full `questions` JSONB
 * when `question_count` is available.
 */
export async function fetchTryoutMetaByShareCode(
  shareCode: string
): Promise<{ tryout: ShareLookupTryoutMeta | null; error: PostgrestError | null }> {
  const admin = createAdminClient();

  const runQuery = async (useCountCol: boolean) => {
    const countOrQuestionsField = useCountCol ? 'question_count' : 'questions';
    return admin
      .from('tryouts')
      .select(
        `id, user_id, title, share_code, max_shared_users, ${countOrQuestionsField}, created_at`
      )
      .eq('share_code', shareCode)
      .maybeSingle<RawShareLookupRow>();
  };

  let data: RawShareLookupRow | null = null;
  let error: PostgrestError | null = null;

  if (shouldTryQuestionCountColumn()) {
    const res = await runQuery(true);
    if (!res.error) {
      questionCountSupported = true;
      questionCountCheckedAt = Date.now();
      data = res.data;
    } else if (isMissingQuestionCountColumnError(res.error)) {
      questionCountSupported = false;
      questionCountCheckedAt = Date.now();
      const fallback = await runQuery(false);
      data = fallback.data;
      error = fallback.error;
    } else {
      error = res.error;
    }
  } else {
    const res = await runQuery(false);
    data = res.data;
    error = res.error;
  }

  if (error || !data) {
    return { tryout: null, error };
  }

  const questionCount =
    typeof data.question_count === 'number'
      ? data.question_count
      : Array.isArray(data.questions)
        ? data.questions.length
        : 0;

  return {
    tryout: {
      id: data.id,
      user_id: data.user_id,
      title: data.title,
      share_code: data.share_code,
      max_shared_users: data.max_shared_users,
      questionCount,
      created_at: data.created_at,
    },
    error: null,
  };
}
