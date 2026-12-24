import { getClientIp } from '@/lib/clientIp';
import { checkCsrf } from '@/lib/csrf';
import { checkRateLimit, rateLimitedResponse } from '@/lib/rateLimit';
import { isLocale, LOCALE_COOKIE } from '@/i18n/locales';
import { NextResponse } from 'next/server';

const LIMIT = 30;
const WINDOW_MS = 60_000;
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** Remembers the chosen language. Open to signed-out visitors. */
export async function POST(request: Request) {
  const csrfError = checkCsrf(request);
  if (csrfError) return csrfError;

  const limit = checkRateLimit(`locale:${getClientIp(request)}`, LIMIT, WINDOW_MS);
  if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSeconds);

  const body = await request.json().catch(() => null);
  const locale: unknown = body?.locale;
  if (!isLocale(locale)) {
    return NextResponse.json({ message: 'Unsupported language' }, { status: 400 });
  }

  const response = NextResponse.json({ locale });
  response.cookies.set(LOCALE_COOKIE, locale, { path: '/', maxAge: ONE_YEAR_SECONDS, sameSite: 'lax' });
  return response;
}
