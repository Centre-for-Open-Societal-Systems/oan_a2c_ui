import {
  canAccessFromRoutes,
  isProtectedRoute,
  readIamRoutingSession,
  readRoutingSession,
} from '@/features/auth/rbac';
import { isSessionIdle, readAppIamSession } from '@/lib/activeSession';
import { buildCsp } from '@/lib/csp';
import { isLoanRouteHidden } from '@/lib/featureFlags';
import { getClientIp } from '@/lib/clientIp';
import { applyIamCookies, canRefreshIamSession, clearLoginOptionCookie, revokeIamSession } from '@/lib/iamSession';
import {
    AUTH_TOKEN_COOKIE,
    clearAuthTokenCookie,
    clearSessionCookies,
    readSessionAccess,
    REFRESH_TOKEN_COOKIE,
    touchActivityCookie,
} from '@/lib/session';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Per-request nonce + CSP. The nonce is forwarded on the request headers so
  // Next can stamp it onto its own bootstrap/inline scripts; it is also set on
  // the response so the browser enforces it.
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('content-security-policy', csp);

  const withCsp = (response: NextResponse) => {
    response.headers.set('Content-Security-Policy', csp);
    return response;
  };

  const redirectToLogin = (reason?: string) => {
    const loginUrl = new URL('/login', request.url);
    if (reason) loginUrl.searchParams.set('reason', reason);
    return withCsp(NextResponse.redirect(loginUrl));
  };

  const token = request.cookies.get(AUTH_TOKEN_COOKIE)?.value;
  const localState = readRoutingSession(token);
  const hasRefreshToken = !!request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  // Development Agents and farmers can sign in through an IAM login option: the
  // session is then that IAM's cookies, not ours (lib/iamSession.ts). A local
  // session wins when a browser somehow holds both — it is the one this app
  // issued. The proxy route makes the same choice.
  const iam = localState === 'none' && !hasRefreshToken ? readAppIamSession(request) : null;
  const sessionState = iam
    ? readIamRoutingSession(iam.option.home, iam.option.routes, iam.exp)
    : localState;
  const canRenew = iam ? canRefreshIamSession(iam) : hasRefreshToken;

  // 0. Idle timeout. The activity cookie outlives its own max-age only while
  //    someone is actually using the app, so its absence alongside a session
  //    cookie means the screen has been unattended past the policy window.
  //    Handled before anything else so an idle session cannot be routed as live.
  if (sessionState !== 'none' && isSessionIdle(request)) {
    const revoked = iam ? await revokeIamSession(iam, getClientIp(request)) : null;
    // As on sign-out: the provider's logout URL when only the browser can end
    // its session there.
    const response = revoked?.logoutUrl
      ? withCsp(NextResponse.redirect(revoked.logoutUrl))
      : redirectToLogin('idle');
    clearSessionCookies(response);
    if (iam) clearLoginOptionCookie(response);
    applyIamCookies(response, revoked?.setCookies ?? []);
    return response;
  }

  // 1. Authenticated routes.
  //
  //    `active` is the plain case. `expired` is accepted only while a refresh
  //    token is present: the access token is meant to expire every 15 minutes
  //    and be rotated by /api/auth/refresh, so bouncing on expiry alone would
  //    sign everyone out four times an hour. Once both are gone — after logout,
  //    or after a failed refresh clears them — the session is over.
  //
  //    This replaces a bare "is the cookie non-empty" test, which accepted any
  //    string at all as proof of a session.
  const isAuthenticated =
    sessionState === 'active' || (sessionState === 'expired' && canRenew);

  if (isProtectedRoute(pathname) && !isAuthenticated) {
    const response = redirectToLogin(hasRefreshToken ? 'session' : undefined);

    // A cookie that did not survive validation is not merely useless, it is
    // misleading — drop it rather than leave it to fail the same way next time.
    //
    // But drop only the broken one. `clearSessionCookies` here also destroyed a
    // perfectly good refresh token, turning a recoverable state (truncated or
    // stale access-token cookie, backend token-format change) into a full
    // re-login and orphaning the backend's refresh-token row. The refresh token
    // is opaque and backend-validated, so keeping it costs nothing and lets
    // `/api/auth/refresh` mint a new access token on the next API call.
    //
    // The request is still bounced rather than let through: a token that does
    // not decode says nothing about who this is, so route guarding below has nothing
    // to enforce with, and rendering an authenticated shell without it would be
    // worse than asking for a sign-in.
    if (token) clearAuthTokenCookie(response);
    return response;
  }

  // 2. Permission-based routing (routing/UX only — the backend authorizes every
  //    API call). Send a user from a page they may not open to where they belong.
  const access = iam ? iam.option : readSessionAccess(request);
  const rawHome = access?.home ?? '/profile';
  const productHome =
    rawHome === '/agent-dashboard'
      ? access?.routes?.includes('/agent-loan-products')
        ? '/agent-loan-products'
        : null
      : access?.routes?.includes('/loan-products')
        ? '/loan-products'
        : access?.routes?.includes('/agent-loan-products')
          ? '/agent-loan-products'
          : null;
  const home =
    isLoanRouteHidden(rawHome)
      ? access?.routes?.includes('/leads')
        ? '/leads'
        : productHome ?? (access?.routes?.includes('/farmer-dashboard') ? '/farmer-dashboard' : '/profile')
      : rawHome;
  const canVisit = access?.routes ? canAccessFromRoutes(access.routes, pathname) : true;

  // Prevent signed-in visitors from sitting on any login page — send them to the
  // home route for their actual role, not a hardcoded one.
  if ((pathname === '/login' || pathname.startsWith('/login/')) && isAuthenticated) {
    return withCsp(NextResponse.redirect(new URL(home, request.url)));
  }

  // Block navigation to routes the user may not open.
  if (isAuthenticated && !canVisit) {
    return withCsp(NextResponse.redirect(new URL(home, request.url)));
  }

  const response = withCsp(NextResponse.next({ request: { headers: requestHeaders } }));

  // A page navigation is a person doing something, so it restarts the idle
  // timer. Background API polling deliberately does not — see the note on
  // SESSION_ACTIVITY_COOKIE in lib/session.ts.
  if (isAuthenticated) touchActivityCookie(response);

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
