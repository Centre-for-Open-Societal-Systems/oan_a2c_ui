/**
 * Runtime feature flags for hiding loan surfaces (frontend-only; backend APIs remain authoritative).
 *
 * - NEXT_PUBLIC_HIDE_BANK_CATALOG=true hides the loan product catalogue (product lists,
 *   product approvals, loan discovery, and product metric tiles).
 * - NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS=true hides loan application reads, creation, and writes
 *   across agent and bank views (application lists, detail, create/apply/submit flows, and
 *   application tables/tiles). On farmer views, applying for a loan is hidden while
 *   `/my-applications` and Recent Applications stay visible — farmers keep their own applications
 *   under both flags.
 *
 * Set these on the running container: the server reads its env and the root layout passes the
 * values to the browser on <html>, so one image serves every environment.
 */
function readRuntimeFlag(
  datasetKey: 'hideBankCatalog' | 'hideLoanApplications',
  envKey: string
): boolean {
  const fromServer =
    typeof document === 'undefined' ? undefined : document.documentElement.dataset[datasetKey];
  if (fromServer !== undefined) return fromServer === 'true';
  // Looked up through a variable so that Next cannot fix the value at build time.
  return process.env[envKey] === 'true';
}

export function isBankCatalogHidden(): boolean {
  return readRuntimeFlag('hideBankCatalog', 'NEXT_PUBLIC_HIDE_BANK_CATALOG');
}

export function isLoanApplicationsHidden(): boolean {
  return readRuntimeFlag('hideLoanApplications', 'NEXT_PUBLIC_HIDE_LOAN_APPLICATIONS');
}

export function isLoanTypeHidden(): boolean {
  return isBankCatalogHidden() || isLoanApplicationsHidden();
}

export const LOAN_PRODUCT_DOCTYPES: ReadonlySet<string> = new Set([
  'A2C Loan Product',
]);

export const LOAN_APPLICATION_DOCTYPES: ReadonlySet<string> = new Set([
  'A2C Loan Application',
]);

export const LOAN_DOCTYPES: ReadonlySet<string> = new Set([
  ...LOAN_PRODUCT_DOCTYPES,
  ...LOAN_APPLICATION_DOCTYPES,
]);

export function isLoanDoctypeHidden(doctype: string): boolean {
  if (isBankCatalogHidden() && LOAN_PRODUCT_DOCTYPES.has(doctype)) return true;
  if (isLoanApplicationsHidden() && LOAN_APPLICATION_DOCTYPES.has(doctype)) return true;
  return false;
}

export function isLoanPermissionHidden(permission: string): boolean {
  const sep = permission.indexOf(':');
  const doctype = sep === -1 ? permission : permission.slice(0, sep);
  return isLoanDoctypeHidden(doctype);
}

/**
 * Route prefixes for loan product catalogue and discovery screens.
 * Farmer apply sub-route (`/discover-loans/apply`) belongs to applications.
 * Dev-agent `/loan-discovery/apply` saves lead credit information (not a loan application),
 * so it follows the catalogue flag like the rest of credit information.
 */
export const LOAN_PRODUCT_ROUTE_PREFIXES: ReadonlyArray<string> = [
  // Farmer view
  '/discover-loans',
  // Dev-agent view (includes /loan-discovery/apply credit-info form)
  '/loan-discovery',
  // Bank admin / marketplace view
  '/loan-products',
  '/product-approvals',
  // Bank agent view
  '/agent-loan-products',
];

/**
 * Route prefixes for loan application reads, creation, and writes.
 * Farmer `/my-applications` is deliberately absent: farmers keep their own applications under both flags.
 */
export const LOAN_APPLICATION_ROUTE_PREFIXES: ReadonlyArray<string> = [
  // Farmer apply flow
  '/discover-loans/apply',
  // Dev-agent view
  '/loan-application-dashboard',
  '/dev-application-lists',
  '/update-loan-application-status',
  '/loans',
  // Bank admin / marketplace view
  '/application-lists',
  // Bank agent view
  '/agent-application-lists',
];

/**
 * Bank dashboards that show product metrics alongside loan applications.
 * Hidden whenever loan applications are hidden, since without the applications
 * table only the header card and metric tiles remain.
 */
export const LOAN_SHARED_ROUTE_PREFIXES: ReadonlyArray<string> = [
  '/dashboard',
  '/agent-dashboard',
];

/**
 * Combined list of all loan route prefixes (products, applications, and shared dashboards).
 */
export const LOAN_ROUTE_PREFIXES: ReadonlyArray<string> = [
  ...LOAN_PRODUCT_ROUTE_PREFIXES,
  ...LOAN_APPLICATION_ROUTE_PREFIXES,
  ...LOAN_SHARED_ROUTE_PREFIXES,
];

const LEAD_NEW_LOAN_APPLICATION_RE = /^\/leads\/[^/]+\/new-loan-application(?:\/|$)/;

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** True when `pathname` belongs to a loan application surface (including apply flows). */
export function isLoanApplicationRoutePath(pathname: string): boolean {
  if (LEAD_NEW_LOAN_APPLICATION_RE.test(pathname)) return true;
  return LOAN_APPLICATION_ROUTE_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

/** True when `pathname` belongs to a loan product catalogue surface (excluding apply flows). */
export function isLoanProductRoutePath(pathname: string): boolean {
  if (isLoanApplicationRoutePath(pathname)) return false;
  return LOAN_PRODUCT_ROUTE_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

/** True when `pathname` is a bank dashboard shared between product metrics and applications. */
export function isSharedLoanDashboardPath(pathname: string): boolean {
  return LOAN_SHARED_ROUTE_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

/** True when `pathname` belongs to any loan product, loan application, or shared dashboard surface. */
export function isLoanRoutePath(pathname: string): boolean {
  return (
    isLoanApplicationRoutePath(pathname) ||
    isLoanProductRoutePath(pathname) ||
    isSharedLoanDashboardPath(pathname)
  );
}

/** True when `pathname` should be hidden given the current runtime values of both flags. */
export function isLoanRouteHidden(pathname: string): boolean {
  if (isLoanApplicationRoutePath(pathname)) return isLoanApplicationsHidden();
  if (isLoanProductRoutePath(pathname)) return isBankCatalogHidden();
  if (isSharedLoanDashboardPath(pathname)) {
    return isLoanApplicationsHidden();
  }
  return false;
}
