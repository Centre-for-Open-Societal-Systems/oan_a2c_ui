'use client';

import { DashboardShell, resolvePageTitle } from '@/components/layout/DashboardShell';
import { useBankSections } from '@/components/layout/useBankSections';
import { useFieldSections } from '@/components/layout/useFieldSections';
import { usePermission } from '@/features/auth/hooks/usePermission';
import { usePathname } from 'next/navigation';
import React from 'react';

export default function DevAgentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isBankUser = usePermission('bank.view');
  const bankSections = useBankSections();
  const fieldSections = useFieldSections();
  // Bank staff who open /loan-discovery from a lead's credit section keep their bank sidebar.
  const navigationSections = isBankUser ? bankSections : fieldSections;

  return (
    <DashboardShell
      sections={navigationSections}
      pageTitle={resolvePageTitle(navigationSections, pathname)}
    >
      {children}
    </DashboardShell>
  );
}
