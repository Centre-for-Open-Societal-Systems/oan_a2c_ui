'use client';

import { DashboardShell, resolvePageTitle } from '@/components/layout/DashboardShell';
import { NavItem, NavSection } from '@/components/Sidebar';
import { useCan } from '@/features/auth/hooks/useCan';
import { FileText, LayoutDashboard, Package, Search, Users } from 'lucide-react';
import { usePathname } from 'next/navigation';
import React, { useMemo } from 'react';

export default function LeadsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const canReadLeads = useCan('A2C Lead', 'read');
  const canReadProducts = useCan('A2C Loan Product', 'read');
  const canReadApplications = useCan('A2C Loan Application', 'read');
  const canReadBank = useCan('A2C Participating Bank', 'read');

  const navigationSections = useMemo<NavSection[]>(() => {
    if (canReadBank) {
      const items: NavItem[] = [
        {
          path: '/agent-dashboard',
          activePaths: ['/agent-dashboard'],
          label: 'Dashboard',
          icon: LayoutDashboard,
        },
        {
          path: '/agent-loan-products',
          activePaths: ['/agent-loan-products'],
          label: 'Loan Products',
          icon: Package,
        },
        {
          path: '/agent-application-lists',
          activePaths: ['/agent-application-lists'],
          label: 'Application List',
          icon: FileText,
        },
      ];
      if (canReadLeads) {
        items.push({
          path: '/leads',
          activePaths: ['/leads', '/leads/new'],
          label: 'Leads',
          icon: Users,
        });
      }
      return [{ title: 'DASHBOARDS', items }];
    }

    const items: NavItem[] = [];
    if (canReadLeads) {
      items.push({
        path: '/leads',
        activePaths: ['/leads', '/leads/new'],
        label: 'Leads Dashboard',
        icon: Users,
      });
    }
    if (canReadProducts) {
      items.push({
        path: '/loan-discovery',
        activePaths: ['/loan-discovery'],
        label: 'Discover Loans',
        icon: Search,
      });
    }
    if (canReadApplications) {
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
