'use client';

import { DashboardShell, resolvePageTitle } from '@/components/layout/DashboardShell';
import { useBankAdminGate } from '@/components/layout/useBankAdminGate';
import { useBankSections } from '@/components/layout/useBankSections';
import { useFieldSections } from '@/components/layout/useFieldSections';
import { usePermission } from '@/features/auth/hooks/usePermission';
import { usePathname } from 'next/navigation';
import React from 'react';

export default function LeadsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isBankUser = usePermission('bank.view');
  const { authResolved, needsOnboarding } = useBankAdminGate(usePermission('bank.admin'));
  const bankSections = useBankSections();
  const fieldSections = useFieldSections();
  // A bank user (admin, agent or helpdesk) gets the shared bank sidebar.
  const navigationSections = isBankUser ? bankSections : fieldSections;

  // Until the session loads, `user` is null and every role would briefly see the wrong sidebar;
  // a bank admin whose bank is not set up goes to onboarding instead of this page.
  if (!authResolved || needsOnboarding) {
    return null;
  }

  return (
    <DashboardShell
      sections={navigationSections}
      pageTitle={resolvePageTitle(navigationSections, pathname)}
    >
      {children}
    </DashboardShell>
  );
}
