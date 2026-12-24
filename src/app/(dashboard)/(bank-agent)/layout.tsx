'use client';

import { DashboardShell, resolvePageTitle } from '@/components/layout/DashboardShell';
import { useBankSections } from '@/components/layout/useBankSections';
import { usePathname } from 'next/navigation';
import React from 'react';

// The sidebar is built from permissions (useBankSections). The catalog endpoints behind "Discover
// Loans" are farmer/dev-agent only, so a bank user browses its own bank's catalog under Loan Products.
export default function BankAgentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const navigationSections = useBankSections();

  return (
    <DashboardShell sections={navigationSections} pageTitle={resolvePageTitle(navigationSections, pathname)}>
      {children}
    </DashboardShell>
  );
}
