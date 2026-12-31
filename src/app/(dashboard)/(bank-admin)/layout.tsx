'use client';

import { DashboardShell, resolvePageTitle } from '@/components/layout/DashboardShell';
import { useBankAdminGate } from '@/components/layout/useBankAdminGate';
import { useBankSections } from '@/components/layout/useBankSections';
import { usePathname } from 'next/navigation';

// Only for paths with no nav item of their own; a matching nav item's label wins.
const PAGE_TITLES: Record<string, string> = {
  '/profile': 'My Profile',
  '/kyc-compliance': 'KYC & Compliance',
};

export default function BankAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { authResolved, needsOnboarding } = useBankAdminGate();
  const navigationSections = useBankSections();

  // Don't mount the dashboard (and fire its stats fetch) until we know the bank
  // is provisioned — avoids the flash + the failing request during the redirect.
  if (!authResolved || needsOnboarding) {
    return null;
  }

  return (
    <DashboardShell
      sections={navigationSections}
      pageTitle={resolvePageTitle(navigationSections, pathname, PAGE_TITLES)}
    >
      {children}
    </DashboardShell>
  );
}
