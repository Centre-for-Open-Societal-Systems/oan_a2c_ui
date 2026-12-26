import {
  allowedRoutesFromPermissions,
  homeRouteFromPermissions,
} from '@/features/auth/rbac';
import { resolveUserType } from '@/features/auth/permissions';
import { getClientIp } from '@/lib/clientIp';
import { fetchIamUser, isAccessTokenDropped, readIamSession, setLoginOptionCookie } from '@/lib/iamSession';
import { logger } from '@/lib/logger';
import { clearSessionCookies, touchActivityCookie } from '@/lib/session';
import { backToSsoLogin, ssoLoginPath } from '@/lib/ssoRedirect';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

/**
 * Where IAM sends the browser once it has opened the session: the URL
 * `/api/auth/sso/login` gave as `return_url`. IAM's cookies (shared parent
 * domain) arrive with this request; `login_option` says whose to read.
 *
 * Access is decided by `/v1/auth/me`, never by roles decoded from the token:
 * it runs the backend's full token check, creates the user on a first login,
 * and returns the user's roles in this app, including default roles the token
 * never shows. The routes it opens are stored in `login_option` for routing.
 *
 * A user with no role here is sent back, but not logged out of IAM: their IAM
 * session is valid for other apps.
 *
 * Drops any local session the browser still held, so the two session kinds
 * never mix.
 *
 * Answers with a tiny page that navigates on, not a 30x: the redirect chain
 * that got here started at the identity provider, and a browser withholds
 * `SameSite=Strict` cookies on every hop of a chain that started cross-site.
 * A navigation this page starts itself is same-site.
 */
export async function GET(request: NextRequest) {
  const from = ssoLoginPath(request.nextUrl.searchParams.get('from'));

  const session = readIamSession(request);
  if (!session) return backToSsoLogin('sso_failed', from);
  if (isAccessTokenDropped(session)) return backToSsoLogin('sso_token_too_large', from);
  if (!session.accessToken) return backToSsoLogin('sso_failed', from);

  let user: Awaited<ReturnType<typeof fetchIamUser>>;
  try {
    user = await fetchIamUser(session.accessToken, session.option.key, getClientIp(request));
  } catch (error) {
    logger.error('SSO landing could not load the user:', error);
    return backToSsoLogin('sso_down', from);
  }

  const userType = user ? resolveUserType(user.userType, user.permissions) : undefined;
  const href = user ? homeRouteFromPermissions(user.permissions, userType) : null;
  if (!href) return backToSsoLogin('sso_no_access', from);

  const routes = allowedRoutesFromPermissions(user!.permissions, userType);

  const response = new NextResponse(
    `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${href}"><title>Signing in</title></head><body><a href="${href}">Continue</a></body></html>`,
    {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      },
    }
  );
  clearSessionCookies(response);
  touchActivityCookie(response);
  setLoginOptionCookie(response, {
    ...session.option,
    home: href,
    routes,
  });
  return response;
}
