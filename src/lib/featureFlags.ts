/**
 * Set NEXT_PUBLIC_HIDE_BANK_CATALOG=true to hide all loan application (read,
 * create, write) and loan product UI across agent and bank views. The farmer view
 * hides only loan discovery and applying; their own applications stay visible.
 * Frontend-only: backend APIs remain authoritative. Set it on the running
 * container: the server reads its env and the root layout passes the value to
 * the browser on <html>, so one image serves every environment.
 */
export function isBankCatalogHidden(): boolean {
  const fromServer = typeof document === 'undefined' ? undefined : document.documentElement.dataset.hideBankCatalog;
  if (fromServer !== undefined) return fromServer === 'true';
  // Looked up through a variable so that Next cannot fix the value at build time.
  const key = 'NEXT_PUBLIC_HIDE_BANK_CATALOG';
  return process.env[key] === 'true';
}

export const LOAN_DOCTYPES: ReadonlySet<string> = new Set([
  'A2C Loan Application',
  'A2C Loan Product',
]);

export function isLoanPermissionHidden(permission: string): boolean {
  if (!isBankCatalogHidden()) return false;
  const sep = permission.indexOf(':');
  const doctype = sep === -1 ? permission : permission.slice(0, sep);
  return LOAN_DOCTYPES.has(doctype);
}

/**
 * Route prefixes for loan products, loan discovery, and loan applications across
 * farmer, dev-agent, and bank views.
 */
export const LOAN_ROUTE_PREFIXES: ReadonlyArray<string> = [
  // Farmer view: `/my-applications` is deliberately absent, a farmer keeps their applications.
  '/discover-loans',
  // Dev-agent view
  '/loan-discovery',
  '/loan-application-dashboard',
  '/dev-application-lists',
  '/update-loan-application-status',
  '/loans',
  // Bank admin / marketplace view
  '/dashboard',
  '/loan-products',
  '/product-approvals',
  '/application-lists',
  // Bank agent view
  '/agent-dashboard',
  '/agent-loan-products',
  '/agent-application-lists',
];

const LEAD_NEW_LOAN_APPLICATION_RE = /^\/leads\/[^/]+\/new-loan-application(?:\/|$)/;

/** True when `pathname` belongs to a hidden loan product or loan application surface. */
export function isLoanRoutePath(pathname: string): boolean {
  if (LEAD_NEW_LOAN_APPLICATION_RE.test(pathname)) return true;
  return LOAN_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
