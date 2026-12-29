'use client';

import { DashboardHeader } from '@/components/header/DashboardHeader';
import { usePathname } from 'next/navigation';

export default function PortalAccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // Onboarding is reached by an authenticated (but not-yet-provisioned) bank
  // admin, so it gets the dashboard header with the profile menu rather than the
  // public login/create-account header.
  const isOnboarding = pathname.startsWith('/onboarding');

  return (
    <div className="min-h-screen bg-legacy-f8f9fa flex flex-col font-sans">
      {isOnboarding && <DashboardHeader />}
      {children}
    </div>
  );
}
