import type { NavItem, NavSection } from '@/components/Sidebar';
import { isLoanRouteHidden } from '@/lib/featureFlags';
import { ClipboardCheck, FileText, LayoutDashboard, Package, ShieldCheck, Users } from 'lucide-react';

export interface BankNavInput {
  /** Only picks the URLs: a bank admin's pages are /dashboard, an agent's are /agent-dashboard. */
  isBankAdmin: boolean;
  bankStatus: string | null | undefined;
  /** Straight from get_stats: `total - active` would also count Rejected and Archived products. */
  pendingApprovals: number | undefined;
  canReadLeads: boolean;
  canReadApplications: boolean;
  canReadProducts: boolean;
  /**
   * Whether the user holds the raw `A2C Loan Application:read` grant before feature-flag hiding.
   * Defaults to `canReadApplications` so callers without raw grant info still exclude helpdesk
   * users, while keeping Loan Products visible when only
   * NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS is true (Dashboard is filtered out by isLoanRouteHidden).
   */
  hasApplicationGrant?: boolean;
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
  const hasApplicationAccess = input.hasApplicationGrant ?? input.canReadApplications;

  const items: NavItem[] = [
    ...(hasApplicationAccess
      ? [{ path: home, activePaths: [home], label: 'Dashboard', icon: LayoutDashboard }]
      : []),
    // Reading products alone is not enough: the product pages are part of the application surface
    // and the route guard keeps a helpdesk out of them.
    ...(input.canReadProducts && hasApplicationAccess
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
  return [
    {
      title: 'DASHBOARDS',
      items: items.filter((i) => !isLoanRouteHidden(i.path)),
    },
  ];
}
