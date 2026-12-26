import { readIamSession, type IamSession } from '@/lib/iamSession';
import { isIdleExpired, SESSION_ACTIVITY_COOKIE } from '@/lib/session';

// An SSO (IAM) session as this app sees it. Local sessions keep their own
// cookies and code paths (lib/session.ts); this only answers "does the request
// carry an IAM session that belongs to this app?".
//
// A single sign-on session reaches every app on the shared parent domain,
// including users provisioned only for another one. Only a user the landing
// route found holding a role of this app (`login_option.kind`, from `/me`)
// counts as signed in here; anyone else is a guest, and their session is left
// alone for the apps it is for.
//
// The idle timeout applies to it as to a local session, and ends it at the
// identity provider too (A2C-642). Otherwise the next sign-in on the same browser
// goes straight back in without credentials.

interface CookieReader {
  cookies: { get(name: string): { value: string } | undefined };
}

/** The request's IAM session when it belongs to this app, else null. */
export function readAppIamSession(request: CookieReader): IamSession | null {
  const iam = readIamSession(request);
  return iam?.option.home && iam.option.routes?.length ? iam : null;
}

/** True when a session of either kind has gone quiet for longer than the idle policy. */
export function isSessionIdle(request: CookieReader): boolean {
  return (
    isIdleExpired(request) ||
    (!!readAppIamSession(request) && !request.cookies.get(SESSION_ACTIVITY_COOKIE)?.value)
  );
}
