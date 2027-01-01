import type { NavSection } from '@/components/Sidebar';
import { usePermission } from '@/features/auth/hooks/usePermission';
import { selectBankStatus } from '@/features/auth/store/authSlice';
import { selectSellerStats } from '@/features/seller/store/loanProductsSlice';
import { useAppSelector } from '@/store/hooks';
import { useMemo } from 'react';

import { bankSections } from './bankAdminNavigation';

/** The signed-in bank user's sidebar, built from what they can read. */
export function useBankSections(): NavSection[] {
  const bankStatus = useAppSelector(selectBankStatus);
  const pendingApprovals = useAppSelector(selectSellerStats)?.pending_products;
  const canReadLeads = usePermission('leads.view');
  const canReadApplications = usePermission('loan_applications.view');
  const canReadProducts = usePermission('bank_products.view');
  const canApproveProducts = usePermission('products.approve');
  const isBankAdmin = usePermission('bank.admin');
  const canAccessStaffPortal = usePermission('bank_staff.portal');

  return useMemo(
    () =>
      bankSections({
        isBankAdmin,
        bankStatus,
        pendingApprovals,
        canReadLeads,
        canReadApplications,
        canReadProducts,
        canAccessStaffPortal,
        canApproveProducts,
      }),
    [isBankAdmin, bankStatus, pendingApprovals, canReadLeads, canReadApplications, canReadProducts, canAccessStaffPortal, canApproveProducts]
  );
}
