import { describe, expect, it } from 'vitest';
import {
  allowedRoutesFromPermissions,
  canAccess,
  canAccessFromRoutes,
  homeRouteFromPermissions,
  isProtectedRoute,
  readIamRoutingSession,
  readRoutingSession,
} from './rbac';

/** Builds an unsigned JWT-shaped token. Signature is never checked here. */
function tokenWith(claims: Record<string, unknown>): string {
  const encode = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${encode({ alg: 'HS256', kid: 'v1' })}.${encode(claims)}.signature`;
}

const inFuture = Math.floor(Date.now() / 1000) + 900;
const inPast = Math.floor(Date.now() / 1000) - 60;

describe('readRoutingSession', () => {
  it('reports an unexpired token with a known role as active', () => {
    const session = readRoutingSession(tokenWith({ user_type: 'dev_agent', exp: inFuture }));

    expect(session).toEqual({ state: 'active', kind: 'dev_agent' });
  });

  it('reports an expired token as expired but still yields the role', () => {
    // Not the same as signed out: the access token lives 15 minutes while the
    // session lives for days behind the refresh token.
    const session = readRoutingSession(tokenWith({ user_type: 'bank_admin', exp: inPast }));

    expect(session).toEqual({ state: 'expired', kind: 'bank_admin' });
  });

  it('rejects an arbitrary non-empty cookie value', () => {
    // The guard used to accept any non-empty string, so typing a cookie into
    // devtools handed you the authenticated shell.
    expect(readRoutingSession('x')).toEqual({ state: 'none', kind: null });
    expect(readRoutingSession('not.a.jwt')).toEqual({ state: 'none', kind: null });
  });

  it('rejects a token with the wrong number of segments', () => {
    expect(readRoutingSession('aaa.bbb')).toEqual({ state: 'none', kind: null });
  });

  it('rejects a well-formed token that carries no expiry', () => {
    expect(readRoutingSession(tokenWith({ user_type: 'farmer' }))).toEqual({
      state: 'none',
      kind: null,
    });
  });

  it('rejects a well-formed token whose role is not one of ours', () => {
    expect(readRoutingSession(tokenWith({ user_type: 'root', exp: inFuture }))).toEqual({
      state: 'none',
      kind: null,
    });
  });

  it('treats a missing cookie as no session', () => {
    expect(readRoutingSession(undefined)).toEqual({ state: 'none', kind: null });
  });
});

describe('isProtectedRoute', () => {
  it.each([
    '/leads',
    '/leads/LEAD-0001',
    '/dashboard',
    '/farmer-dashboard',
    '/agent-dashboard',
    '/my-applications',
    '/discover-loans',
    '/loan-products',
    '/product-approvals',
    '/kyc-compliance',
    '/loan-application-dashboard',
    '/agent-application-lists',
    '/dev-application-lists',
    '/application-lists',
    '/profile',
  ])('protects %s', (pathname) => {
    expect(isProtectedRoute(pathname)).toBe(true);
  });

  it.each(['/', '/login', '/login/bank-admin', '/create-account', '/reset-password'])(
    'leaves %s open',
    (pathname) => {
      expect(isProtectedRoute(pathname)).toBe(false);
    }
  );
});

describe('canAccess: application lists', () => {
  // The three lists render the same component against the same endpoint, and
  // the endpoint answers differently per role — a bank role sees only its own
  // bank's non-Draft applications, a Development Agent sees the pipeline across
  // banks. Each portal owns its own route, so none may wander into another's.
  it('lets a bank agent reach its own applications list', () => {
    expect(canAccess('bank_agent', '/agent-application-lists')).toBe(true);
  });

  it('keeps every other role out of the bank applications list', () => {
    expect(canAccess('dev_agent', '/agent-application-lists')).toBe(false);
    expect(canAccess('bank_admin', '/agent-application-lists')).toBe(false);
    expect(canAccess('farmer', '/agent-application-lists')).toBe(false);
    expect(canAccess('marketplace', '/agent-application-lists')).toBe(false);
  });

  it('lets a dev agent reach its own applications list', () => {
    expect(canAccess('dev_agent', '/dev-application-lists')).toBe(true);
  });

  it('keeps bank roles out of the dev agent applications list', () => {
    expect(canAccess('bank_agent', '/dev-application-lists')).toBe(false);
    expect(canAccess('bank_admin', '/dev-application-lists')).toBe(false);
    expect(canAccess('farmer', '/dev-application-lists')).toBe(false);
  });

  it('lets a bank admin reach its own applications list', () => {
    expect(canAccess('bank_admin', '/application-lists')).toBe(true);
    expect(canAccess('marketplace', '/application-lists')).toBe(true);
  });

  it('keeps non-admin roles out of the bank admin applications list', () => {
    expect(canAccess('bank_agent', '/application-lists')).toBe(false);
    expect(canAccess('dev_agent', '/application-lists')).toBe(false);
    expect(canAccess('farmer', '/application-lists')).toBe(false);
  });
});

describe('SSO (IAM) sessions', () => {
  it('reads an expired SSO token as expired, not as signed out', () => {
    const past = Math.floor(Date.now() / 1000) - 60;

    expect(readIamRoutingSession('/leads', ['/leads'], past)).toBe('expired');
    expect(readIamRoutingSession(undefined, ['/leads'], past)).toBe('none');
  });

  it('requires home and routes from DocPerm to consider an IAM session active', () => {
    const future = Math.floor(Date.now() / 1000) + 60;

    expect(readIamRoutingSession('/farmer-dashboard', ['/farmer-dashboard'], future)).toBe('active');
    expect(readIamRoutingSession('/leads', [], future)).toBe('none');
    expect(readIamRoutingSession(undefined, undefined, future)).toBe('none');
  });
});

describe('DocPerm routing helpers', () => {
  it('derives home routes per realm and keeps empty/unmatched grants as null', () => {
    expect(homeRouteFromPermissions(['A2C Farmer Profile:read'], 'beneficiary')).toBe('/farmer-dashboard');
    expect(homeRouteFromPermissions(['A2C Lead:read'], 'beneficiary')).toBeNull();
    expect(homeRouteFromPermissions(['A2C Farmer Profile:read'], 'agent')).toBeNull();
    expect(homeRouteFromPermissions(['A2C Lead:read'], 'agent')).toBe('/leads');
    expect(homeRouteFromPermissions(['A2C Participating Bank:delete'], 'agent')).toBe('/dashboard');
    expect(homeRouteFromPermissions(['A2C Participating Bank:write'], 'partner')).toBe('/dashboard');
    expect(homeRouteFromPermissions(['A2C Participating Bank:create'], 'partner')).toBe('/dashboard');
    expect(homeRouteFromPermissions(['A2C Participating Bank:delete'], 'partner')).toBe('/dashboard');
    expect(homeRouteFromPermissions(['A2C Loan Application:read'], 'partner')).toBe('/agent-dashboard');
    expect(homeRouteFromPermissions(['A2C Lead:read'], 'partner')).toBe('/leads');
  });

  it('keeps homeRouteFromPermissions and allowedRoutesFromPermissions aligned for create-only admins', () => {
    const perms = ['A2C Participating Bank:create'];
    expect(homeRouteFromPermissions(perms)).toBe('/dashboard');
    expect(allowedRoutesFromPermissions(perms)).toContain('/dashboard');
    expect(allowedRoutesFromPermissions(perms, 'partner')).toContain('/dashboard');
  });

  it('returns no routes when grants do not match the realm', () => {
    expect(allowedRoutesFromPermissions(['A2C Farmer Profile:read'], 'agent')).toEqual([]);
    expect(allowedRoutesFromPermissions(['A2C Lead:read'], 'beneficiary')).toEqual([]);
  });

  it('denies protected routes when allowed routes are empty and allows neutral routes', () => {
    expect(canAccessFromRoutes([], '/leads')).toBe(false);
    expect(canAccessFromRoutes(['/leads'], '/leads/LD-1')).toBe(true);
    expect(canAccessFromRoutes(['/leads'], '/dashboard')).toBe(false);
    expect(canAccessFromRoutes([], '/profile')).toBe(true);
  });
});
