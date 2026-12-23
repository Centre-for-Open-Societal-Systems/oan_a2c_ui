'use client';

import { DashboardShell, resolvePageTitle } from '@/components/layout/DashboardShell';
import { NavItem, NavSection } from '@/components/Sidebar';
import { useCan } from '@/features/auth/hooks/useCan';
import { isBankAdminPermissions } from '@/features/auth/rbac';
import { selectBankStatus, selectUser } from '@/features/auth/store/authSlice';
import { selectSellerStats } from '@/features/seller/store/loanProductsSlice';
import { useAppSelector } from '@/store/hooks';
import { ClipboardCheck, FileText, LayoutDashboard, Package, Search, ShieldCheck, Users } from 'lucide-react';
import { usePathname } from 'next/navigation';
import React, { useMemo } from 'react';

export default function LeadsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = useAppSelector(selectUser);
  const bankStatus = useAppSelector(selectBankStatus);
  const sellerStats = useAppSelector(selectSellerStats);
  const canReadLeads = useCan('A2C Lead', 'read');
  const canReadProducts = useCan('A2C Loan Product', 'read');
  const canReadApplications = useCan('A2C Loan Application', 'read');
  const canReadBank = useCan('A2C Participating Bank', 'read');
  const isBankAdmin = isBankAdminPermissions(user?.permissions ?? []);

  const navigationSections = useMemo<NavSection[]>(() => {
    if (canReadBank && isBankAdmin) {
      const items: NavItem[] = [
        { path: '/dashboard', activePaths: ['/dashboard'], label: 'Dashboard', icon: LayoutDashboard },
        { path: '/loan-products', activePaths: ['/loan-products'], label: 'Loan Products', icon: Package },
        { path: '/application-lists', activePaths: ['/application-lists'], label: 'Application List', icon: FileText },
        ...(canReadLeads
          ? [{ path: '/leads', activePaths: ['/leads', '/leads/new'], label: 'Leads', icon: Users }]
          : []),
        {
          path: '/product-approvals',
          activePaths: ['/product-approvals'],
          label: 'Product Approvals',
          icon: ClipboardCheck,
          badge: sellerStats?.pending_products,
        },
        ...(bankStatus === 'In Review'
          ? [
              {
                path: '/kyc-compliance',
                activePaths: ['/kyc-compliance'],
                label: 'KYC & Compliance',
                icon: ShieldCheck,
                badge: 1,
              },
            ]
          : []),
      ];
      return [{ title: 'DASHBOARDS', items }];
    }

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
  }, [canReadLeads, canReadProducts, canReadApplications, canReadBank, isBankAdmin, bankStatus, sellerStats]);

  return (
    <DashboardShell
      sections={navigationSections}
      pageTitle={resolvePageTitle(navigationSections, pathname)}
    >
      {children}
    </DashboardShell>
  );
}
