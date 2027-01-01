import { homeRouteFromPermissions, sessionAccessFromPermissions } from '@/features/auth/rbac';
import { authEnvelopeLogMessage } from '@/lib/api/authEnvelope';
import { AUTH_MESSAGES } from '@/lib/authMessages';
import { getClientIp } from '@/lib/clientIp';
import { isSessionIdle, readAppIamSession } from '@/lib/activeSession';
import { checkCsrf } from '@/lib/csrf';
import { applyIamCookies, clearLoginOptionCookie, fetchIamUser, refreshIamSession, setLoginOptionCookie, type IamSession } from '@/lib/iamSession';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { flattenMe } from '@/lib/meMapper';
import { resolveLoginKey } from '@/features/auth/permissions';
import { checkRateLimit, rateLimitedResponse } from '@/lib/rateLimit';
import { RATE_LIMITS } from '@/lib/securityConfig';
import {
    clearSessionCookies,
    isIdleExpired,
    PORTAL_COOKIE,
    readRememberMe,
    readSessionAccess,
    REFRESH_TOKEN_COOKIE,
    setSessionCookies,
    type SessionAccess,
} from '@/lib/session';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

/**
 * Renews an SSO (IAM) session through oan_auth_service, which has the option's
 * IAM refresh it and answers with IAM's new cookies, relayed unchanged. When
 * the session is over the browser's session ends too; when IAM is unreachable
 * it is kept, and the caller can try again.
 */
async function renewIamSession(iam: IamSession, clientIp: string): Promise<NextResponse> {
  const renewed = await refreshIamSession(iam, clientIp);
  if (renewed.status === 'down') {
    return NextResponse.json({ message: AUTH_MESSAGES.signInUnavailable }, { status: 503 });
  }
  if (renewed.status === 'ended') {
    const response = endSession(AUTH_MESSAGES.sessionExpired);
    clearLoginOptionCookie(response);
    applyIamCookies(response, renewed.setCookies);
    return response;
  }
  const response = NextResponse.json({ success: true, message: 'Token refreshed successfully' });
  applyIamCookies(response, renewed.setCookies);
  // Reload routing access from `/me` with the current runtime feature flags so
  // role or flag changes take effect on IAM sessions, matching password refresh.
  try {
    const user = await fetchIamUser(renewed.accessToken, clientIp);
    if (user) {
      const loginKey = resolveLoginKey(iam.option.key, user.permissions);
      const home = homeRouteFromPermissions(user.permissions, loginKey);
      if (home) {
        const access = sessionAccessFromPermissions(user.permissions, loginKey);
        setLoginOptionCookie(response, { ...iam.option, home: access.home, routes: access.routes });
      }
    }
  } catch (error) {
    logger.error('Could not reload IAM session access:', error);
  }
  return response;
}

/** The session's routing access from its current grants, or null when `/me` cannot be read. */
async function loadSessionAccess(token: string, portal: string | undefined, clientIp: string): Promise<SessionAccess | null> {
  try {
    const response = await fetch(`${env.API_BASE_URL}/v1/auth/me`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, 'X-Forwarded-For': clientIp },
    });
    if (!response.ok) return null;
    const me = flattenMe((await response.json())?.data);
    if (!me) return null;
    const permissions = (me.permissions as string[] | undefined) ?? [];
    return sessionAccessFromPermissions(permissions, resolveLoginKey(portal, permissions));
  } catch (error) {
    logger.error('Could not reload session access:', error);
    return null;
  }
}

/** Ends the session in the browser and tells the client to sign in again. */
function endSession(message: string, status = 401): NextResponse {
  const response = NextResponse.json({ message }, { status });
  clearSessionCookies(response);
  return response;
}

export async function POST(request: NextRequest) {
  try {
    // CSRF: this endpoint mints a fresh access token from a cookie the browser
    // sends automatically, so without an origin check any site could keep a
    // session warm — or force a token rotation that logs the real tab out.
    const csrfError = checkCsrf(request);
    if (csrfError) return csrfError;

    const clientIp = getClientIp(request);
    const limit = checkRateLimit(
      `refresh:${clientIp}`,
      RATE_LIMITS.refresh.limit,
      RATE_LIMITS.refresh.windowMs
    );
    if (!limit.allowed) {
      logger.security(`Refresh rate limit exceeded for ${clientIp}`);
      return rateLimitedResponse(limit.retryAfterSeconds);
    }

    const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

    if (!refreshToken) {
      const iam = readAppIamSession(request);
      if (iam && !isSessionIdle(request)) return renewIamSession(iam, clientIp);
      // Idle: `login_option` stays, so the sign-out the client does next can
      // still end the session at IAM.
      return endSession(AUTH_MESSAGES.sessionExpired);
    }

    // An idle session must not be revivable. `fetchApi` retries any 401 by
    // calling this route, so without this check a background poll firing after
    // the idle window would hand back a fresh token and quietly undo the
    // timeout on an unattended screen.
    if (isIdleExpired(request)) {
      logger.security('Refresh refused: session exceeded the idle timeout');
      return endSession(AUTH_MESSAGES.sessionExpired);
    }

    // Call external API to refresh the JWT
    const response = await fetch(`${env.API_BASE_URL}/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Forwarded-For': clientIp,
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      // Logged, not returned: the backend distinguishes "expired", "revoked" and
      // "unknown token", and relaying that tells a caller holding a stolen token
      // which of those it is holding.
      logger.security(
        `Token refresh failed on backend, status ${response.status}:`,
        authEnvelopeLogMessage(data)
      );
      return endSession(AUTH_MESSAGES.sessionExpired);
    }

    const token = data?.data?.access_token as string | undefined;
    const newRefreshToken = data?.data?.refresh_token as string | undefined;

    if (!token || !newRefreshToken) {
      logger.error('Invalid token payload returned from refresh API');
      return endSession(AUTH_MESSAGES.sessionExpired);
    }

    const nextResponse = NextResponse.json({
      success: true,
      message: 'Token refreshed successfully',
    });

    // Reissue on the *original* session's terms. The remember-me choice is read
    // back from its own cookie rather than assumed: previously this route always
    // applied the 30-day lifetime, so the first refresh silently promoted a
    // 24-hour session into a month-long one. The backend does the same on its
    // side — it stores `remember_me` on the token row and honours it on rotation.
    setSessionCookies(nextResponse, {
      token,
      refreshToken: newRefreshToken,
      rememberMe: readRememberMe(request),
      // A role change takes effect here. If `/me` fails, keep what was stored.
      access: (await loadSessionAccess(token, request.cookies.get(PORTAL_COOKIE)?.value, clientIp)) ?? readSessionAccess(request) ?? undefined,
    });

    return nextResponse;
  } catch (error) {
    logger.error('Refresh Proxy Error:', error);
    return NextResponse.json({ message: AUTH_MESSAGES.sessionExpired }, { status: 500 });
  }
}
