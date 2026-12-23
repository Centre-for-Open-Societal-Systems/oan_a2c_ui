import type { NavItem, NavSection } from '@/components/Sidebar';
import { isBankCatalogHidden, isLoanRoutePath } from '@/lib/featureFlags';
import { ClipboardCheck, FileText, LayoutDashboard, Package, ShieldCheck, Users } from 'lucide-react';

/** The bank admin's sidebar, shared by the bank-admin and leads layouts so they cannot drift. */
export function bankAdminSections({
  bankStatus,
  pendingApprovals,
  canReadLeads,
}: {
  bankStatus: string | null | undefined;
  /** Straight from get_stats: `total - active` would also count Rejected and Archived products. */
  pendingApprovals: number | undefined;
  canReadLeads: boolean;
}): NavSection[] {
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
      badge: pendingApprovals,
    },
    // KYC is only actionable while the bank is still being reviewed;
    // once approved the section has nothing left to collect.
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
  return [
    {
      title: 'DASHBOARDS',
      items: isBankCatalogHidden() ? items.filter((i) => !isLoanRoutePath(i.path)) : items,
    },
  ];
}
