// What each role's DocPerm rows in oan_a2c_service grant, narrowed to what the
// permission map reads. Test data only.

import { allowedRoutesFromPermissions, canAccessFromRoutes } from './rbac';

const grants = (doctype: string, ...rights: string[]) => rights.map((right) => `A2C ${doctype}:${right}`);

export const ROLE_GRANTS = {
  bank_admin: [
    ...grants('Participating Bank', 'read', 'write'),
    ...grants('Loan Application', 'read', 'create', 'write', 'report'),
    ...grants('Loan Product', 'read', 'create', 'write', 'delete'),
    ...grants('Lead', 'read'),
    ...grants('Visit Schedule', 'read'),
    ...grants('Farmer Profile', 'read', 'create', 'write'),
  ],
  bank_agent: [
    ...grants('Participating Bank', 'read'),
    ...grants('Loan Application', 'read', 'report'),
    ...grants('Loan Product', 'read', 'create', 'write'),
    ...grants('Lead', 'read', 'work'),
    ...grants('Visit Schedule', 'read', 'create', 'write'),
    ...grants('Farmer Profile', 'read', 'create', 'write'),
  ],
  dev_agent: [
    ...grants('Loan Application', 'read', 'create', 'write', 'report'),
    ...grants('Loan Product', 'read'),
    ...grants('Lead', 'read', 'work'),
    ...grants('Visit Schedule', 'read', 'create', 'write'),
    ...grants('Farmer Profile', 'read', 'create', 'write'),
  ],
  farmer: [
    ...grants('Farmer Profile', 'read', 'write'),
    ...grants('Loan Application', 'read', 'create', 'write'),
    ...grants('Loan Product', 'read'),
  ],
  platform_admin: [
    ...grants('Participating Bank', 'read', 'create', 'write', 'delete'),
    ...grants('Loan Application', 'read', 'create', 'write', 'report'),
    ...grants('Loan Product', 'read', 'create', 'write', 'delete'),
    ...grants('Lead', 'read', 'create', 'write', 'work'),
    ...grants('Visit Schedule', 'read', 'create', 'write'),
    ...grants('Farmer Profile', 'read', 'create', 'write'),
  ],
} satisfies Record<string, string[]>;

export type Role = keyof typeof ROLE_GRANTS;

/** Whether the route guard lets a user holding this role's grants open `pathname`. */
export function canOpen(role: Role, pathname: string): boolean {
  return canAccessFromRoutes(allowedRoutesFromPermissions(ROLE_GRANTS[role]), pathname);
}

/** The pages in an allowed-routes list, without the refused action pages. */
export const openPages = (routes: ReadonlyArray<string>) => routes.filter((r) => !r.startsWith('!'));
