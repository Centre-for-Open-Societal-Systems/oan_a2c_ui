import { selectAuthStatus, selectUser } from '@/features/auth/store/authSlice';
import { fetchDashboardStats, selectSellerStats } from '@/features/seller/store/loanProductsSlice';
import { isBankCatalogHidden, isLoanApplicationsHidden } from '@/lib/featureFlags';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * The checks every bank-admin page shell needs before it renders: wait for the session,
 * send a bank admin whose bank is not set up yet to onboarding, and load the stats the
 * Product Approvals badge shows. `enabled` is false for a user who is not a bank admin, so
 * a shared shell can call it without redirecting or fetching for them.
 */
export function useBankAdminGate(enabled = true): { authResolved: boolean; needsOnboarding: boolean } {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const authStatus = useAppSelector(selectAuthStatus);
  const sellerStats = useAppSelector(selectSellerStats);

  // getMe has finished (either way) — until then `user` is null simply because
  // the session hasn't loaded, not because the bank is unprovisioned.
  const authResolved = authStatus === 'succeeded' || authStatus === 'failed';
  // A bank_admin whose bank isn't set up yet comes back with all bank fields
  // null. The dashboard needs a provisioned bank (its stats fetch 404s
  // otherwise), so gate these users to onboarding.
  const needsOnboarding =
    enabled &&
    Boolean(
      user?.permissions.some(
        (p) => p === 'A2C Participating Bank:write' || p === 'A2C Participating Bank:create'
      ) && !user?.permissions.includes('A2C Participating Bank:delete')
    ) &&
    !user?.bankId;

  useEffect(() => {
    if (authResolved && needsOnboarding) {
      router.replace('/onboarding');
    }
  }, [authResolved, needsOnboarding, router]);

  // The Product Approvals badge needs the same stats the dashboard shows. Fetched
  // here so the count is right on every page of the portal, not just the one that
  // happens to load stats for its own tiles.
  useEffect(() => {
    const allHidden = isBankCatalogHidden() && isLoanApplicationsHidden();
    if (enabled && !allHidden && authResolved && !needsOnboarding && !sellerStats) {
      dispatch(fetchDashboardStats());
    }
  }, [enabled, authResolved, needsOnboarding, sellerStats, dispatch]);

  return { authResolved, needsOnboarding };
}
