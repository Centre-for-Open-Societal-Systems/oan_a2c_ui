// The one map from the backend's grants (`"<DocType>:<right>"`, `permissions` of `/v1/auth/me`)
// to what this app shows. Routes, menus and controls ask for a key here rather than naming
// grants or roles themselves.
//
// Two levels: the key of the login card that was pressed picks the portal's screens, and the
// grants refine them.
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

/** The key of a login option (`OAN IAM Service` id), which picks the portal. */
export type LoginKey = 'agent' | 'partner' | 'beneficiary';

const FIELD: readonly LoginKey[] = ['agent'];
const BANK: readonly LoginKey[] = ['partner'];
const FARMER: readonly LoginKey[] = ['beneficiary'];
const STAFF: readonly LoginKey[] = ['agent', 'partner'];

interface Rule {
  /** Only these portals have it; absent means every one. */
  logins?: readonly LoginKey[];
  /** Every one is needed. */
  all?: readonly string[];
  /** Grants checked without feature-flag hiding, used to distinguish portal roles (e.g. helpdesk vs bank staff). */
  rawAll?: readonly string[];
  /** At least one is needed. */
  any?: readonly string[];
  /** None may be held: separates the screens of a bank's admins from its other staff. */
  none?: readonly string[];
}

const PERMISSIONS = {
  'bank.view': { logins: BANK, all: [BANK_READ] },
  'bank.manage': { logins: BANK, all: ['A2C Participating Bank:write'] },
  'bank.delete': { logins: BANK, all: ['A2C Participating Bank:delete'] },
  'bank.admin': { logins: BANK, any: BANK_ADMIN },
  'bank_staff.portal': { logins: BANK, all: [BANK_READ], none: BANK_ADMIN },
  'bank_products.view': { logins: BANK, all: [BANK_READ, 'A2C Loan Product:read'] },
  'bank_admin_products.view': { logins: BANK, all: [BANK_READ, 'A2C Loan Product:read'], any: BANK_ADMIN },
  'bank_applications.view': { logins: BANK, all: ['A2C Loan Application:read'], any: BANK_ADMIN },
  'bank_staff_applications.view': { logins: BANK, all: [BANK_READ, 'A2C Loan Application:read'], none: BANK_ADMIN },
  'products.create': { logins: BANK, all: ['A2C Loan Product:create'] },
  'products.write': { logins: BANK, all: ['A2C Loan Product:write'] },
  'products.approve': { logins: BANK, all: ['A2C Loan Product:delete'] },

  'leads.view': { logins: STAFF, all: [LEAD_READ] },
  'leads.create': { logins: STAFF, all: ['A2C Lead:create'] },
  'leads.assign': { logins: STAFF, all: ['A2C Lead:write'] },
  'leads.work': { logins: STAFF, all: [LEAD_WORK] },
  'leads.reject': { logins: STAFF, all: ['A2C Lead:reject'] },
  'visits.schedule': { logins: STAFF, all: ['A2C Visit Schedule:create', LEAD_WORK] },

  'loan_applications.view': { all: ['A2C Loan Application:read'] },
  'loan_applications.create': { logins: STAFF, all: ['A2C Loan Application:create', LEAD_WORK] },
  'loan_applications.stage': { logins: BANK, all: ['A2C Loan Application:report', BANK_READ] },
  'field_applications.view': { logins: FIELD, all: ['A2C Loan Application:read', LEAD_READ] },
  'loan_discovery.view': { logins: FIELD, all: ['A2C Loan Product:read', LEAD_READ] },
  'loan_discovery.apply': {
    logins: FIELD,
    all: ['A2C Loan Product:read', LEAD_WORK],
  },

  'farmer.portal': { logins: FARMER, all: ['A2C Farmer Profile:read'] },
  'farmer.discover': {
    logins: FARMER,
    all: ['A2C Farmer Profile:read', 'A2C Loan Product:read'],
  },
} satisfies Record<string, Rule>;

export type PermissionKey = keyof typeof PERMISSIONS;

/**
 * The portal of the login card `loginKey`. Without a known one (no card recorded, or `local`) it
 * follows the grants: bank staff read their bank, field agents read leads.
 */
export function resolveLoginKey(loginKey: unknown, grants: ReadonlyArray<string>): LoginKey {
  if (loginKey === 'agent' || loginKey === 'partner' || loginKey === 'beneficiary') return loginKey;
  if (grants.includes(BANK_READ)) return 'partner';
  if (grants.includes(LEAD_READ)) return 'agent';
  return grants.includes('A2C Farmer Profile:read') ? 'beneficiary' : 'partner';
}

/** Whether the portal and `grants` satisfy `key`. Loan grants do not count while their matching feature flag is hidden. */
export function can(
  grants: ReadonlyArray<string>,
  key: PermissionKey,
  loginKey: LoginKey = resolveLoginKey(undefined, grants)
): boolean {
  const rule: Rule = PERMISSIONS[key];
  const has = (grant: string) => grants.includes(grant) && !isLoanPermissionHidden(grant);
  const hasRaw = (grant: string) => grants.includes(grant);
  return (
    (rule.logins?.includes(loginKey) ?? true) &&
    (rule.all?.every(has) ?? true) &&
    (rule.rawAll?.every(hasRaw) ?? true) &&
    (rule.any?.some(has) ?? true) &&
    !(rule.none?.some(has) ?? false)
  );
}

// Path -> key. A pattern covers the path and everything under it; `[id]` is any one segment.
export const PAGES: ReadonlyArray<readonly [string, PermissionKey]> = [
  ['/agent-dashboard', 'bank_staff.portal'],
  ['/agent-loan-products', 'bank_products.view'],
  ['/agent-application-lists', 'bank_staff_applications.view'],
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
  ['/loan-products', 'bank_admin_products.view'],
  ['/agent-loan-products', 'bank_products.view'],
  ['/farmer-dashboard', 'farmer.portal'],
];
