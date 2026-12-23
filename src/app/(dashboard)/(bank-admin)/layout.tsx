'use client';

import { DashboardShell, resolvePageTitle } from '@/components/layout/DashboardShell';
import { bankAdminSections } from '@/components/layout/bankAdminNavigation';
import { useBankAdminGate } from '@/features/seller/hooks/useBankAdminGate';
import { useCan } from '@/features/auth/hooks/useCan';
import { selectBankStatus } from '@/features/auth/store/authSlice';
import { selectSellerStats } from '@/features/seller/store/loanProductsSlice';
import { useAppSelector } from '@/store/hooks';
import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

// Only for paths with no nav item of their own; a matching nav item's label wins.
const PAGE_TITLES: Record<string, string> = {
  '/profile': 'My Profile',
  '/kyc-compliance': 'KYC & Compliance',
};

export default function BankAdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const bankStatus = useAppSelector(selectBankStatus);
  const sellerStats = useAppSelector(selectSellerStats);
  const canReadLeads = useCan('A2C Lead', 'read');
  const { authResolved, needsOnboarding } = useBankAdminGate();

  const navigationSections = useMemo(
    () => bankAdminSections({ bankStatus, pendingApprovals: sellerStats?.pending_products, canReadLeads }),
    [bankStatus, sellerStats, canReadLeads]
  );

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
