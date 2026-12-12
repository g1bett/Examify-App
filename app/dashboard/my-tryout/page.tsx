import { redirect } from 'next/navigation';
import { getCachedUser } from '@/lib/server/auth';
import { fetchOwnerTryoutsWithMeta } from '@/lib/server/tryout-summary';
import { MyTryoutClient } from '@/components/dashboard/MyTryoutClient';

export default async function MyTryoutPage() {
  const user = await getCachedUser();

  if (!user) {
    redirect('/login');
  }

  const hydratedTryouts = await fetchOwnerTryoutsWithMeta(user.id);

  return <MyTryoutClient initialTryouts={hydratedTryouts} />;
}
