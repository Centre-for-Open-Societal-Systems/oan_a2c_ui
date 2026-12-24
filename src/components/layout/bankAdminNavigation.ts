import type { NavItem, NavSection } from '@/components/Sidebar';
import { ClipboardCheck, FileText, LayoutDashboard, Package, ShieldCheck, Users } from 'lucide-react';

/**
 * Set NEXT_PUBLIC_HIDE_BANK_CATALOG=true to drop Dashboard, Loan Products and Product Approvals
 * from the sidebar. Navigation only: the pages and APIs stay reachable by URL. Next inlines
 * NEXT_PUBLIC_* at build time, so changing it needs a rebuild.
 */
const HIDE_BANK_CATALOG = process.env.NEXT_PUBLIC_HIDE_BANK_CATALOG === 'true';
const CATALOG_PATHS = new Set([
  '/dashboard',
  '/loan-products',
  '/product-approvals',
  '/agent-dashboard',
  '/agent-loan-products',
]);

export interface BankNavInput {
  /** Only picks the URLs: a bank admin's pages are /dashboard, an agent's are /agent-dashboard. */
  isBankAdmin: boolean;
  bankStatus: string | null | undefined;
  /** Straight from get_stats: `total - active` would also count Rejected and Archived products. */
  pendingApprovals: number | undefined;
  canReadLeads: boolean;
  canReadApplications: boolean;
  canReadProducts: boolean;
  /** Product approval is the delete grant on a product; only a bank admin holds it. */
  canApproveProducts: boolean;
}

/**
 * The sidebar of a bank user (admin, agent or helpdesk), shared by every bank layout so they
 * cannot drift. Every entry follows the permission behind it, for every role alike; the role
 * only decides which URLs the entries point at.
 */
export function bankSections(input: BankNavInput): NavSection[] {
  const { isBankAdmin, bankStatus, pendingApprovals } = input;
  const home = isBankAdmin ? '/dashboard' : '/agent-dashboard';
  const products = isBankAdmin ? '/loan-products' : '/agent-loan-products';
  const applications = isBankAdmin ? '/application-lists' : '/agent-application-lists';

  const items: NavItem[] = [
    ...(input.canReadApplications
      ? [{ path: home, activePaths: [home], label: 'Dashboard', icon: LayoutDashboard }]
      : []),
    // Reading products alone is not enough: the product pages are part of the application surface
    // and the route guard keeps a helpdesk out of them.
    ...(input.canReadProducts && input.canReadApplications
      ? [{ path: products, activePaths: [products], label: 'Loan Products', icon: Package }]
      : []),
    ...(input.canReadApplications
      ? [{ path: applications, activePaths: [applications], label: 'Application List', icon: FileText }]
      : []),
    ...(input.canReadLeads
      ? [{ path: '/leads', activePaths: ['/leads', '/leads/new'], label: 'Leads', icon: Users }]
      : []),
    ...(input.canApproveProducts
      ? [
          {
            path: '/product-approvals',
            activePaths: ['/product-approvals'],
            label: 'Product Approvals',
            icon: ClipboardCheck,
            badge: pendingApprovals,
          },
        ]
      : []),
    // KYC is only actionable while the bank is still being reviewed;
    // once approved the section has nothing left to collect.
    ...(isBankAdmin && bankStatus === 'In Review'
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
  return [{ title: 'DASHBOARDS', items: HIDE_BANK_CATALOG ? items.filter((i) => !CATALOG_PATHS.has(i.path)) : items }];
}
