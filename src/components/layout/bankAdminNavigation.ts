import type { NavItem, NavSection } from '@/components/Sidebar';
import { ClipboardCheck, FileText, LayoutDashboard, Package, ShieldCheck, Users } from 'lucide-react';

/**
 * Set NEXT_PUBLIC_HIDE_BANK_CATALOG=true to drop Dashboard, Loan Products and Product Approvals
 * from the sidebar. Navigation only: the pages and APIs stay reachable by URL. Next inlines
 * NEXT_PUBLIC_* at build time, so changing it needs a rebuild.
 */
const HIDE_BANK_CATALOG = process.env.NEXT_PUBLIC_HIDE_BANK_CATALOG === 'true';
const CATALOG_PATHS = new Set(['/dashboard', '/loan-products', '/product-approvals']);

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
    { title: 'DASHBOARDS', items: HIDE_BANK_CATALOG ? items.filter((i) => !CATALOG_PATHS.has(i.path)) : items },
  ];
}
