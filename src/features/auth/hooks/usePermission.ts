import { useAppSelector } from '@/store/hooks';

import { can, type PermissionKey } from '../permissions';
import { selectPermissions, selectUserType } from '../store/authSlice';

/** Whether the signed-in user holds `key`. False while the session is still restoring. */
export function usePermission(key: PermissionKey): boolean {
  return can(useAppSelector(selectPermissions), key, useAppSelector(selectUserType));
}
