// The one map from the backend's grants (`"<DocType>:<right>"`, `permissions` of `/v1/auth/me`)
// to what this app shows. Routes, menus and controls ask for a key here rather than naming
// grants or roles themselves.
//
// Two levels: the user type picks the portal's screens (`/me` answers it from the login card
// that was pressed), and the grants refine them.
//
// This is what to show, not authorization: the backend checks every call.

import { isLoanPermissionHidden } from '@/lib/featureFlags';

const BANK_READ = 'A2C Participating Bank:read';
/** Any of these marks the person who manages a bank (or the platform). */
const BANK_ADMIN = [
  'A2C Participating Bank:write',
  'A2C Participating Bank:create',
  'A2C Participating Bank:delete',
];
const LEAD_READ = 'A2C Lead:read';
/** A custom Permission Type: act on a lead, not only read it. */
const LEAD_WORK = 'A2C Lead:work';

export type UserType = 'field' | 'bank' | 'farmer';

const FIELD: readonly UserType[] = ['field'];
const BANK: readonly UserType[] = ['bank'];
const FARMER: readonly UserType[] = ['farmer'];
const STAFF: readonly UserType[] = ['field', 'bank'];

interface Rule {
  /** Only these portals have it; absent means every one. */
  userTypes?: readonly UserType[];
  /** Every one is needed. */
  all?: readonly string[];
  /** At least one is needed. */
  any?: readonly string[];
  /** None may be held: separates the screens of a bank's admins from its other staff. */
  none?: readonly string[];
}

const PERMISSIONS = {
  'bank.view': { userTypes: BANK, all: [BANK_READ] },
  'bank.manage': { userTypes: BANK, all: ['A2C Participating Bank:write'] },
  'bank.delete': { userTypes: BANK, all: ['A2C Participating Bank:delete'] },
  'bank.admin': { userTypes: BANK, any: BANK_ADMIN },
  'bank_staff.portal': { userTypes: BANK, all: [BANK_READ, 'A2C Loan Application:read'], none: BANK_ADMIN },
  'bank_products.view': { userTypes: BANK, all: [BANK_READ, 'A2C Loan Product:read', 'A2C Loan Application:read'] },
  'bank_applications.view': { userTypes: BANK, all: ['A2C Loan Application:read'], any: BANK_ADMIN },
  'products.approve': { userTypes: BANK, all: ['A2C Loan Product:delete'] },

  'leads.view': { userTypes: STAFF, all: [LEAD_READ] },
  'leads.create': { userTypes: STAFF, all: ['A2C Lead:create'] },
  'leads.assign': { userTypes: STAFF, all: ['A2C Lead:write'] },
  'leads.work': { userTypes: STAFF, all: [LEAD_WORK] },
  'leads.reject': { userTypes: STAFF, all: ['A2C Lead:reject'] },
  'visits.schedule': { userTypes: STAFF, all: ['A2C Visit Schedule:create', LEAD_WORK] },

  'loan_applications.view': { all: ['A2C Loan Application:read'] },
  'loan_applications.create': { userTypes: STAFF, all: ['A2C Loan Application:create', LEAD_WORK] },
  'loan_applications.stage': { userTypes: BANK, all: ['A2C Loan Application:report', BANK_READ] },
  'field_applications.view': { userTypes: FIELD, all: ['A2C Loan Application:read', LEAD_READ] },
  'loan_discovery.view': { userTypes: FIELD, all: ['A2C Loan Product:read', LEAD_READ] },
  'loan_discovery.apply': {
    userTypes: FIELD,
    all: ['A2C Loan Product:read', 'A2C Loan Application:create', LEAD_WORK],
  },

  'farmer.portal': { userTypes: FARMER, all: ['A2C Farmer Profile:read'] },
  'farmer.discover': {
    userTypes: FARMER,
    all: ['A2C Farmer Profile:read', 'A2C Loan Product:read'],
  },
} satisfies Record<string, Rule>;

export type PermissionKey = keyof typeof PERMISSIONS;

/**
 * The portal of `/me`'s `user_type`. Without one (no card recorded, or a login option that has
 * none) it follows the grants: bank staff read their bank, field agents read leads.
 */
export function resolveUserType(userType: unknown, grants: ReadonlyArray<string>): UserType {
  if (userType === 'field' || userType === 'bank' || userType === 'farmer') return userType;
  if (grants.includes(BANK_READ)) return 'bank';
  if (grants.includes(LEAD_READ)) return 'field';
  return grants.includes('A2C Farmer Profile:read') ? 'farmer' : 'bank';
}

/** Whether the portal and `grants` satisfy `key`. Loan grants do not count while the bank catalogue is hidden. */
export function can(
  grants: ReadonlyArray<string>,
  key: PermissionKey,
  userType: UserType = resolveUserType(undefined, grants)
): boolean {
  const rule: Rule = PERMISSIONS[key];
  const has = (grant: string) => grants.includes(grant) && !isLoanPermissionHidden(grant);
  return (
    (rule.userTypes?.includes(userType) ?? true) &&
    (rule.all?.every(has) ?? true) &&
    (rule.any?.some(has) ?? true) &&
    !(rule.none?.some(has) ?? false)
  );
}

// Path -> key. A pattern covers the path and everything under it; `[id]` is any one segment.
export const PAGES: ReadonlyArray<readonly [string, PermissionKey]> = [
  ['/agent-dashboard', 'bank_staff.portal'],
  ['/agent-loan-products', 'bank_staff.portal'],
  ['/agent-application-lists', 'bank_staff.portal'],
  ['/dashboard', 'bank.admin'],
  ['/loan-products', 'bank_products.view'],
  ['/application-lists', 'bank_applications.view'],
  ['/product-approvals', 'products.approve'],
  ['/kyc-compliance', 'bank.admin'],
  ['/leads', 'leads.view'],
  ['/loan-application-dashboard', 'field_applications.view'],
  ['/dev-application-lists', 'field_applications.view'],
  ['/update-loan-application-status', 'field_applications.view'],
  ['/loans', 'field_applications.view'],
  ['/loan-discovery', 'loan_discovery.view'],
  ['/farmer-dashboard', 'farmer.portal'],
  ['/my-applications', 'farmer.portal'],
  ['/discover-loans', 'farmer.discover'],
];

/** Pages under one of the above that need more than it does. */
export const ACTION_PAGES: ReadonlyArray<readonly [string, PermissionKey]> = [
  ['/leads/new', 'leads.create'],
  ['/leads/[id]/new-loan-application', 'loan_applications.create'],
  ['/leads/[id]/schedule', 'visits.schedule'],
  ['/loan-discovery/apply', 'loan_discovery.apply'],
];

export function matchesPage(pattern: string, pathname: string): boolean {
  const path = pathname.split('/');
  return pattern.split('/').every((segment, i) => (segment === '[id]' ? !!path[i] : segment === path[i]));
}

/** Where someone lands: the first of these they may open. */
export const HOMES: ReadonlyArray<readonly [string, PermissionKey]> = [
  ['/dashboard', 'bank.admin'],
  ['/agent-dashboard', 'bank_staff.portal'],
  ['/leads', 'leads.view'],
  ['/farmer-dashboard', 'farmer.portal'],
];
