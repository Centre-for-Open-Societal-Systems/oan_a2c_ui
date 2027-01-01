import { afterEach, describe, expect, it, vi } from 'vitest';

import { bankSections, type BankNavInput } from './bankAdminNavigation';

const none: BankNavInput = {
  isBankAdmin: false,
  bankStatus: 'Active',
  pendingApprovals: 0,
  canReadLeads: false,
  canReadApplications: false,
  canReadProducts: false,
  canApproveProducts: false,
};

const labels = (input: Partial<BankNavInput>) =>
  bankSections({ ...none, ...input })[0]!.items.map((i) => i.label);

describe('bankSections', () => {
  it('shows a helpdesk (leads and products, no applications) Dashboard, Loan Products and Leads', () => {
    expect(labels({ canReadLeads: true, canReadProducts: true })).toEqual([
      'Dashboard',
      'Loan Products',
      'Leads',
    ]);
  });

  it('shows an agent the agent pages, from the permissions it holds', () => {
    const sections = bankSections({ ...none, canReadLeads: true, canReadApplications: true, canReadProducts: true });
    expect(sections[0]!.items.map((i) => i.path)).toEqual([
      '/agent-dashboard',
      '/agent-loan-products',
      '/agent-application-lists',
      '/leads',
    ]);
  });

  it('shows an admin the admin pages and approvals, by the same rule', () => {
    const sections = bankSections({
      ...none,
      isBankAdmin: true,
      canReadLeads: true,
      canReadApplications: true,
      canReadProducts: true,
      canApproveProducts: true,
    });
    expect(sections[0]!.items.map((i) => i.path)).toEqual([
      '/dashboard',
      '/loan-products',
      '/application-lists',
      '/leads',
      '/product-approvals',
    ]);
  });

  it('drops an entry the user cannot read, whatever the role', () => {
    expect(labels({ isBankAdmin: true, canReadApplications: true })).toEqual(['Dashboard', 'Application List']);
  });

  it('shows KYC to a bank admin while the bank is in review', () => {
    expect(labels({ isBankAdmin: true, bankStatus: 'In Review' })).toEqual(['Dashboard', 'KYC & Compliance']);
    expect(labels({ canAccessStaffPortal: false, bankStatus: 'In Review' })).toEqual([]);
  });

  describe('with split loan hiding flags', () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it('hides only product entries when NEXT_PUBLIC_HIDE_BANK_CATALOG is true', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'true');
      vi.stubEnv('NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS', 'false');
      expect(
        labels({
          isBankAdmin: true,
          canReadLeads: true,
          canReadApplications: true,
          canReadProducts: false,
          canApproveProducts: true,
          hasApplicationGrant: true,
        })
      ).toEqual(['Dashboard', 'Application List', 'Leads']);
    });

    it('hides Dashboard and keeps Loan Products when only NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS is true', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'false');
      vi.stubEnv('NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS', 'true');
      expect(
        labels({
          isBankAdmin: true,
          canReadLeads: true,
          canReadApplications: false,
          canReadProducts: true,
          canApproveProducts: true,
          hasApplicationGrant: true,
        })
      ).toEqual(['Loan Products', 'Leads', 'Product Approvals']);
    });

    it('hides Dashboard, Loan Products, Application List, and Product Approvals when both flags are true', () => {
      vi.stubEnv('NEXT_PUBLIC_HIDE_BANK_CATALOG', 'true');
      vi.stubEnv('NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS', 'true');
      expect(
        labels({
          isBankAdmin: true,
          canReadLeads: true,
          canReadApplications: false,
          canReadProducts: false,
          canApproveProducts: true,
          hasApplicationGrant: true,
        })
      ).toEqual(['Leads']);
    });
  });
});
