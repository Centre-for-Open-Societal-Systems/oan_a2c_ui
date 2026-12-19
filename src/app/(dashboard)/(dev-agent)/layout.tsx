'use client';

import { DashboardShell, resolvePageTitle } from '@/components/layout/DashboardShell';
import { NavItem, NavSection } from '@/components/Sidebar';
import { useCan } from '@/features/auth/hooks/useCan';
import { FileText, Search, Users } from 'lucide-react';
import { usePathname } from 'next/navigation';
import React, { useMemo } from 'react';

export default function DevAgentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const canReadLeads = useCan('A2C Lead', 'read');
  const canReadProducts = useCan('A2C Loan Product', 'read');
  const canReadApplications = useCan('A2C Loan Application', 'read');
  const canReadBank = useCan('A2C Participating Bank', 'read');

  const navigationSections = useMemo<NavSection[]>(() => {
    const items: NavItem[] = [];
    if (canReadLeads) {
      items.push({
        path: '/leads',
        activePaths: ['/leads', '/leads/new'],
        label: 'Leads Dashboard',
        icon: Users,
      });
    }
    if (canReadProducts && !canReadBank) {
      items.push({
        path: '/loan-discovery',
        activePaths: ['/loan-discovery'],
        // Same page, same name as the farmer's at /discover-loans. The routes have
        // to differ -- two route groups cannot both own /discover-loans -- but the
        // label is what people read, and one surface should have one name.
        label: 'Discover Loans',
        icon: Search,
      });
    }
    if (canReadApplications && !canReadBank) {
      items.push({
        path: '/dev-application-lists',
        activePaths: ['/dev-application-lists'],
        label: 'Application List',
        icon: FileText,
      });
    }
    return [{ title: 'DASHBOARDS', items }];
  }, [canReadLeads, canReadProducts, canReadApplications, canReadBank]);

  return (
    <DashboardShell
      sections={navigationSections}
      pageTitle={resolvePageTitle(navigationSections, pathname)}
    >
      {children}
    </DashboardShell>
  );
}
