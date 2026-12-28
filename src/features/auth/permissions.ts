// The one map from the backend's grants (`"<DocType>:<right>"`, `permissions` of `/v1/auth/me`)
// to what this app shows. Routes, menus and controls ask for a key here rather than naming
// grants or roles themselves.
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

interface Rule {
  /** Every one is needed. */
  all?: readonly string[];
  /** At least one is needed. */
  any?: readonly string[];
  /** None may be held: separates screens of different audiences that share grants. */
  none?: readonly string[];
}

const PERMISSIONS = {
  'bank.view': { all: [BANK_READ] },
  'bank.manage': { all: ['A2C Participating Bank:write'] },
  'bank.delete': { all: ['A2C Participating Bank:delete'] },
  'bank.admin': { any: BANK_ADMIN },
  'bank_staff.portal': { all: [BANK_READ, 'A2C Loan Application:read'], none: BANK_ADMIN },
  'bank_products.view': { all: [BANK_READ, 'A2C Loan Product:read', 'A2C Loan Application:read'] },
  'bank_applications.view': { all: ['A2C Loan Application:read'], any: BANK_ADMIN },
  'products.approve': { all: ['A2C Loan Product:delete'] },

  'leads.view': { all: [LEAD_READ] },
  'leads.create': { all: ['A2C Lead:create'] },
  'leads.assign': { all: ['A2C Lead:write'] },
  'leads.work': { all: [LEAD_WORK] },
  'leads.reject': { all: ['A2C Lead:reject'] },
  'visits.schedule': { all: ['A2C Visit Schedule:create', LEAD_WORK] },

  'loan_applications.view': { all: ['A2C Loan Application:read'] },
  'loan_applications.create': { all: ['A2C Loan Application:create', LEAD_WORK] },
  'loan_applications.stage': { all: ['A2C Loan Application:report', BANK_READ] },
  'field_applications.view': { all: ['A2C Loan Application:read', LEAD_READ], none: [BANK_READ] },
  'loan_discovery.view': { all: ['A2C Loan Product:read', LEAD_READ], none: [BANK_READ] },
  'loan_discovery.apply': {
    all: ['A2C Loan Product:read', 'A2C Loan Application:create', LEAD_WORK],
    none: [BANK_READ],
  },

  'farmer.portal': { all: ['A2C Farmer Profile:read'], none: [LEAD_READ, BANK_READ] },
  'farmer.discover': {
    all: ['A2C Farmer Profile:read', 'A2C Loan Product:read'],
    none: [LEAD_READ, BANK_READ],
  },
} satisfies Record<string, Rule>;

export type PermissionKey = keyof typeof PERMISSIONS;

/** Whether `grants` satisfy `key`. Loan grants do not count while the bank catalogue is hidden. */
export function can(grants: ReadonlyArray<string>, key: PermissionKey): boolean {
  const rule: Rule = PERMISSIONS[key];
  const has = (grant: string) => grants.includes(grant) && !isLoanPermissionHidden(grant);
  return (
    (rule.all?.every(has) ?? true) && (rule.any?.some(has) ?? true) && !(rule.none?.some(has) ?? false)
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
