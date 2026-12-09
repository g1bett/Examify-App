import { cache } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/server';

/**
 * Request-scoped cached auth lookup for Server Components.
 * Prevents duplicate Supabase Auth network round-trips across layout + page renders.
 */
export const getCachedUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;
  return user;
});
