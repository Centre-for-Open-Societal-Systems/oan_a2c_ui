// Routing decisions made from the permission map (`./permissions`).
//
// IMPORTANT: This is routing/UX, NOT authorization. The security boundary is the
// backend, which verifies the token and authorizes every API call. Here we only
// decide which screens a user is offered, so wrong-portal logins and URL-hacking
// land where they belong instead of in a broken shell.

import { isBankCatalogHidden, isLoanRoutePath } from '@/lib/featureFlags';

import { ACTION_PAGES, can, HOMES, matchesPage, PAGES, type PermissionKey } from './permissions';

const isHiddenPage = (path: string) => isBankCatalogHidden() && isLoanRoutePath(path);

// A login option's realm narrows the audience: a national ID sign-in is a farmer's,
// the others are staff's.
function inRealm(key: PermissionKey, loginKey: string | undefined): boolean {
  const farmerKey = key.startsWith('farmer.');
  if (loginKey === 'beneficiary') return farmerKey;
  if (loginKey === 'agent' || loginKey === 'partner') return !farmerKey;
  return true;
}

/** The landing route for these grants, or null when they open no screen. */
export function homeRouteFromPermissions(
  permissions: ReadonlyArray<string>,
  loginKey?: string
): string | null {
  const held = HOMES.filter(([, key]) => inRealm(key, loginKey) && can(permissions, key));
  const home = held.find(([path]) => !isHiddenPage(path));
  if (home) return home[0];
  return held.length ? '/profile' : null;
}

/**
 * The pages these grants open. An action page they do not open is listed with a
 * leading `!`, so that it is refused under a page they do open.
 */
export function allowedRoutesFromPermissions(
  permissions: ReadonlyArray<string>,
  loginKey?: string
): string[] {
  const allowed = (key: PermissionKey) => inRealm(key, loginKey) && can(permissions, key);
  return [
    ...PAGES.filter(([path, key]) => allowed(key) && !isHiddenPage(path)).map(([path]) => path),
    ...ACTION_PAGES.filter(([, key]) => !allowed(key)).map(([path]) => `!${path}`),
  ];
}

/** The home and allowed routes of a password session, from its `/me` grants. */
export function sessionAccessFromPermissions(permissions: ReadonlyArray<string>): {
  home: string;
  routes: string[];
} {
  return {
    home: homeRouteFromPermissions(permissions) ?? '/profile',
    routes: allowedRoutesFromPermissions(permissions),
  };
}

export function canAccessFromRoutes(routes: ReadonlyArray<string>, pathname: string): boolean {
  if (isHiddenPage(pathname)) return false;
  if (ACTION_PAGES.some(([path]) => matchesPage(path, pathname) && routes.includes(`!${path}`))) {
    return false;
  }
  const page = PAGES.find(([path]) => matchesPage(path, pathname));
  return !page || routes.includes(page[0]);
}

/**
 * The one place a signed-out person lands, whatever role they held.
 *
 * There are per-role sign-in pages (`/login/farmer`, `/login/bank-admin`, …) and
 * sign-out used to return people to the one matching the role they just left.
 * That was wrong in both directions: someone who signs out on a shared machine
 * is shown, and leaves behind, the portal for a role that is no longer theirs to
 * pick — and someone whose session expired mid-task lands on a page that assumes
 * they know which of five portals they belong to. `/login` is the role chooser,
 * so it is the only correct destination for *leaving* a session. The per-role
 * pages remain reachable, as deep links from the chooser.
 */
export const LOGIN_ROUTE = '/login';

/** Why a session ended, surfaced on the login page so the sign-out is explained. */
export type LogoutReason = 'idle' | 'session';

/** `/login`, carrying the reason the previous session ended when there is one. */
export function loginRouteFor(reason?: LogoutReason): string {
  return reason ? `${LOGIN_ROUTE}?reason=${reason}` : LOGIN_ROUTE;
}

// Routes that require a session but no particular grant.
const SHARED_AUTHENTICATED_PAGES: ReadonlyArray<string> = ['/profile'];

// True when `pathname` requires a session: derived from the permission map, so a
// page is protected the moment it appears there.
export function isProtectedRoute(pathname: string): boolean {
  return (
    PAGES.some(([path]) => matchesPage(path, pathname)) ||
    SHARED_AUTHENTICATED_PAGES.some((path) => matchesPage(path, pathname))
  );
}

// Decodes (does NOT verify) the JWT payload segment. Verification is
// intentionally omitted: the frontend has no signing secret/JWKS, and the value
// is used only for routing. The backend verifies the signature.
function decodeJwtClaims(token: string): { exp?: number } | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    // base64url -> base64
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json =
      typeof atob === 'function'
        ? atob(base64)
        : Buffer.from(base64, 'base64').toString('utf-8');
    return JSON.parse(json) as { exp?: number };
  } catch {
    return null;
  }
}

/**
 * What the access-token cookie says about the session, for routing purposes.
 *
 *  - `none`    — no cookie, or its contents are not a usable JWT. Not signed in.
 *  - `active`  — decodes, and has not expired.
 *  - `expired` — decodes, but `exp` has passed. NOT the same as signed out: the
 *                access token lives 15 minutes while the session lives for days
 *                behind the refresh token, so this is the normal steady state
 *                between refreshes.
 */
export type SessionState = 'none' | 'active' | 'expired';

/**
 * Reads the session signal from the access-token cookie.
 *
 * This is routing/UX, NOT authorization — the signature is not verified here
 * (the frontend holds no signing secret) and the backend re-verifies every API
 * call regardless. What it does buy is that an arbitrary non-empty cookie value
 * does not count as a session.
 */
export function readRoutingSession(token: string | undefined): SessionState {
  // A JWT is exactly three dot-separated segments. Checking first keeps a
  // stray cookie value from being probed as base64.
  if (!token || token.split('.').length !== 3) return 'none';

  // Every token our backend issues expires.
  const exp = decodeJwtClaims(token)?.exp;
  if (typeof exp !== 'number') return 'none';

  return exp * 1000 <= Date.now() ? 'expired' : 'active';
}

/**
 * `readRoutingSession` for an SSO session: `home` and `routes` are what the
 * landing route stored from `/me` (`DocPerm` + `loginKey`), `exp` the access
 * token's expiry. An expired token is the normal state between renewals.
 */
export function readIamRoutingSession(
  home: string | undefined,
  routes: ReadonlyArray<string> | undefined,
  exp: number | null
): SessionState {
  if (!home || !routes?.length) return 'none';
  return exp === null || exp * 1000 <= Date.now() ? 'expired' : 'active';
}
