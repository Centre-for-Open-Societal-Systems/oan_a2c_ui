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
   * Whether the user can open the bank-staff portal (`/agent-dashboard`).
   * Defaults to `canReadApplications` when omitted so callers without portal info never show
   * the dashboard to users lacking `A2C Loan Application:read`.
   */
  canAccessStaffPortal?: boolean;
  /**
   * @deprecated No longer gates Dashboard or Loan Products; kept optional for compatibility.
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
  // Match each portal's route guard (`bank.admin` for /dashboard, `bank_staff.portal` for
  // /agent-dashboard). `isLoanRouteHidden` below hides both when NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS is true.
  const canViewDashboard = isBankAdmin || (input.canAccessStaffPortal ?? input.canReadApplications);

  const items: NavItem[] = [
    ...(canViewDashboard
      ? [{ path: home, activePaths: [home], label: 'Dashboard', icon: LayoutDashboard }]
      : []),
    ...(input.canReadProducts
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
