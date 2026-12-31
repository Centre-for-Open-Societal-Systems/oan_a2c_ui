import { getClientIp } from '@/lib/clientIp';
import { checkCsrf } from '@/lib/csrf';
import { logger } from '@/lib/logger';
import { checkRateLimit, rateLimitedResponse } from '@/lib/rateLimit';
import { LOCALE_COOKIE, LOCALES } from '@/i18n/locales';
import { NextResponse } from 'next/server';
import { z } from 'zod';

const LIMIT = 30;
const WINDOW_MS = 60_000;
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const bodySchema = z.object({ locale: z.enum(LOCALES) });

/** Remembers the chosen language. Open to signed-out visitors. */
export async function POST(request: Request) {
  const csrfError = checkCsrf(request);
  if (csrfError) return csrfError;

  const limit = checkRateLimit(`locale:${getClientIp(request)}`, LIMIT, WINDOW_MS);
  if (!limit.allowed) return rateLimitedResponse(limit.retryAfterSeconds);

  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    logger.error('Language change sent a body that is not JSON:', error);
    return NextResponse.json({ message: 'Invalid request body' }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: 'Unsupported language' }, { status: 400 });
  }
  const { locale } = parsed.data;

  const response = NextResponse.json({ locale });
  response.cookies.set(LOCALE_COOKIE, locale, {
    path: '/',
    maxAge: ONE_YEAR_SECONDS,
    sameSite: 'lax',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
  });
  return response;
}
