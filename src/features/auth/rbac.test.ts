import { describe, expect, it } from 'vitest';
import {
  allowedRoutesFromPermissions,
  canAccessFromRoutes,
  homeRouteFromPermissions,
  isProtectedRoute,
  readIamRoutingSession,
  readRoutingSession,
} from './rbac';
import { canOpen, openPages } from './roleGrants.fixture';

/** Builds an unsigned JWT-shaped token. Signature is never checked here. */
function tokenWith(claims: Record<string, unknown>): string {
  const encode = (obj: unknown) =>
    Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${encode({ alg: 'HS256', kid: 'v1' })}.${encode(claims)}.signature`;
}

const inFuture = Math.floor(Date.now() / 1000) + 900;
const inPast = Math.floor(Date.now() / 1000) - 60;

describe('readRoutingSession', () => {
  it('reports an unexpired token as active', () => {
    expect(readRoutingSession(tokenWith({ exp: inFuture }))).toBe('active');
  });

  it('reports an expired token as expired', () => {
    // Not the same as signed out: the access token lives 15 minutes while the
    // session lives for days behind the refresh token.
    expect(readRoutingSession(tokenWith({ exp: inPast }))).toBe('expired');
  });

  it('rejects an arbitrary non-empty cookie value', () => {
    // The guard used to accept any non-empty string, so typing a cookie into
    // devtools handed you the authenticated shell.
    expect(readRoutingSession('x')).toBe('none');
    expect(readRoutingSession('not.a.jwt')).toBe('none');
  });

  it('rejects a token with the wrong number of segments', () => {
    expect(readRoutingSession('aaa.bbb')).toBe('none');
  });

  it('rejects a well-formed token that carries no expiry', () => {
    expect(readRoutingSession(tokenWith({ sub: 'u1' }))).toBe('none');
  });

  it('treats a missing cookie as no session', () => {
    expect(readRoutingSession(undefined)).toBe('none');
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

describe('application lists by role', () => {
  // The three lists render the same component against the same endpoint, and
  // the endpoint answers differently per role — a bank role sees only its own
  // bank's non-Draft applications, a Development Agent sees the pipeline across
  // banks. Each portal owns its own route, so none may wander into another's.
  it('lets a bank agent reach its own applications list', () => {
    expect(canOpen('bank_agent', '/agent-application-lists')).toBe(true);
  });

  it('keeps every other role out of the bank applications list', () => {
    expect(canOpen('dev_agent', '/agent-application-lists')).toBe(false);
    expect(canOpen('bank_admin', '/agent-application-lists')).toBe(false);
    expect(canOpen('farmer', '/agent-application-lists')).toBe(false);
    expect(canOpen('platform_admin', '/agent-application-lists')).toBe(false);
  });

  it('lets a dev agent reach its own applications list', () => {
    expect(canOpen('dev_agent', '/dev-application-lists')).toBe(true);
  });

  it('keeps bank roles out of the dev agent applications list', () => {
    expect(canOpen('bank_agent', '/dev-application-lists')).toBe(false);
    expect(canOpen('bank_admin', '/dev-application-lists')).toBe(false);
    expect(canOpen('farmer', '/dev-application-lists')).toBe(false);
  });

  it('lets a bank admin reach its own applications list', () => {
    expect(canOpen('bank_admin', '/application-lists')).toBe(true);
    expect(canOpen('platform_admin', '/application-lists')).toBe(true);
  });

  it('keeps non-admin roles out of the bank admin applications list', () => {
    expect(canOpen('bank_agent', '/application-lists')).toBe(false);
    expect(canOpen('dev_agent', '/application-lists')).toBe(false);
    expect(canOpen('farmer', '/application-lists')).toBe(false);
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
    expect(homeRouteFromPermissions(['A2C Participating Bank:read', 'A2C Loan Application:read'], 'partner')).toBe(
      '/agent-dashboard'
    );
    expect(homeRouteFromPermissions(['A2C Lead:read'], 'partner')).toBe('/leads');
  });

  it('keeps homeRouteFromPermissions and allowedRoutesFromPermissions aligned for create-only admins', () => {
    const perms = ['A2C Participating Bank:create'];
    expect(homeRouteFromPermissions(perms)).toBe('/dashboard');
    expect(allowedRoutesFromPermissions(perms)).toContain('/dashboard');
    expect(allowedRoutesFromPermissions(perms, 'partner')).toContain('/dashboard');
  });

  it('returns no routes when grants do not match the realm', () => {
    expect(openPages(allowedRoutesFromPermissions(['A2C Farmer Profile:read'], 'agent'))).toEqual([]);
    expect(openPages(allowedRoutesFromPermissions(['A2C Lead:read'], 'beneficiary'))).toEqual([]);
  });

  it('denies protected routes when allowed routes are empty and allows neutral routes', () => {
    expect(canAccessFromRoutes([], '/leads')).toBe(false);
    expect(canAccessFromRoutes(['/leads'], '/leads/LD-1')).toBe(true);
    expect(canAccessFromRoutes(['/leads'], '/dashboard')).toBe(false);
    expect(canAccessFromRoutes([], '/profile')).toBe(true);
  });
});
