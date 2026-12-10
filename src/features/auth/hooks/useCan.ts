import { useAppSelector } from '@/store/hooks';

import { selectPermissions } from '../store/authSlice';

/**
 * Whether the signed-in user holds `action` on `doctype` through the backend's DocPerm
 * (`"<DocType>:<action>"`, from `/auth/me`). Deny-by-default: false while the session is
 * still restoring. Hides controls that would 403; the backend re-checks every call.
 */
export function useCan(doctype: string, action: 'read' | 'create' | 'write' | 'delete' | 'report'): boolean {
  return useAppSelector(selectPermissions).includes(`${doctype}:${action}`);
}
