import type { NavSection } from '@/components/Sidebar';
import { useCan } from '@/features/auth/hooks/useCan';
import { isBankAdminPermissions } from '@/features/auth/rbac';
import { selectBankStatus, selectUser } from '@/features/auth/store/authSlice';
import { selectSellerStats } from '@/features/seller/store/loanProductsSlice';
import { useAppSelector } from '@/store/hooks';
import { useMemo } from 'react';

import { bankSections } from './bankAdminNavigation';

/** The signed-in bank user's sidebar, built from what they can read. */
export function useBankSections(): NavSection[] {
  const user = useAppSelector(selectUser);
  const bankStatus = useAppSelector(selectBankStatus);
  const pendingApprovals = useAppSelector(selectSellerStats)?.pending_products;
  const canReadLeads = useCan('A2C Lead', 'read');
  const canReadApplications = useCan('A2C Loan Application', 'read');
  const canReadProducts = useCan('A2C Loan Product', 'read');
  const canApproveProducts = useCan('A2C Loan Product', 'delete');
  const isBankAdmin = isBankAdminPermissions(user?.permissions ?? []);

  return useMemo(
    () =>
      bankSections({
        isBankAdmin,
        bankStatus,
        pendingApprovals,
        canReadLeads,
        canReadApplications,
        canReadProducts,
        canApproveProducts,
      }),
    [isBankAdmin, bankStatus, pendingApprovals, canReadLeads, canReadApplications, canReadProducts, canApproveProducts]
  );
}
