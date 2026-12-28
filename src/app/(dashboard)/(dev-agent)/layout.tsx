'use client';

import { DashboardShell, resolvePageTitle } from '@/components/layout/DashboardShell';
import { useFieldSections } from '@/components/layout/useFieldSections';
import { usePathname } from 'next/navigation';
import React from 'react';

export default function DevAgentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const navigationSections = useFieldSections();

  return (
    <DashboardShell
      sections={navigationSections}
      pageTitle={resolvePageTitle(navigationSections, pathname)}
    >
      {children}
    </DashboardShell>
  );
}
