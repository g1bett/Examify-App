import { redirect } from 'next/navigation';
import { getCachedUser } from '@/lib/server/auth';
import { fetchRecentSharedTryouts } from '@/lib/server/tryout-summary';
import { SharedTryoutClient } from '@/components/dashboard/SharedTryoutClient';

export default async function SharedTryoutPage() {
  const user = await getCachedUser();

  if (!user) {
    redirect('/login');
  }

  const recentShared = await fetchRecentSharedTryouts(user.id);

  return <SharedTryoutClient recentShared={recentShared} />;
}
