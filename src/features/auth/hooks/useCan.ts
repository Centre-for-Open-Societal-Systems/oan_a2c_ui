import { isLoanDoctypeHidden } from '@/lib/featureFlags';
import { useAppSelector } from '@/store/hooks';

import { selectPermissions } from '../store/authSlice';

/**
 * Whether the signed-in user holds `action` on `doctype` through the backend's DocPerm
 * (`"<DocType>:<action>"`, from `/auth/me`). Deny-by-default: false while the session is
 * still restoring. Hides controls that would 403; the backend re-checks every call.
 * Also returns false for loan product/application doctypes when their matching hide flag is true.
 */
export function useCan(doctype: string, action: 'read' | 'create' | 'write' | 'delete' | 'report' | 'reject'): boolean {
  const permissions = useAppSelector(selectPermissions);
  if (isLoanDoctypeHidden(doctype)) return false;
  return permissions.includes(`${doctype}:${action}`);
}
