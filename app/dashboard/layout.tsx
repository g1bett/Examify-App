import React from 'react';
import { redirect } from 'next/navigation';
import { getCachedUser } from '@/lib/server/auth';
import { getCachedProfile } from '@/lib/server/profile';
import { DashboardShell } from '@/components/dashboard/DashboardShell';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCachedUser();

  if (!user) {
    redirect('/login');
  }

  const profile = await getCachedProfile(user);

  return <DashboardShell initialProfile={profile}>{children}</DashboardShell>;
}
