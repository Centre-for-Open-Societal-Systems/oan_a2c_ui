// @vitest-environment node
import { AUTH_MESSAGES } from '@/lib/authMessages';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from './route';

vi.mock('@/lib/env', () => ({ env: { API_BASE_URL: 'http://backend.test/api' } }));
vi.mock('@/lib/csrf', () => ({ checkCsrf: () => null }));
vi.mock('@/lib/rateLimit', () => ({
  checkRateLimit: () => ({ allowed: true }),
  rateLimitedResponse: vi.fn(),
}));

const backendReplies = (status: number, body: unknown) =>
  vi.spyOn(global, 'fetch').mockResolvedValue(Response.json(body, { status }));

const signIn = () =>
  POST(
    new Request('http://localhost/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ usr: 'admin@bank.com', pwd: 'correct-horse' }),
    })
  );

describe('POST /api/auth/login', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('says the user is not active, and sets no session cookie', async () => {
    backendReplies(403, {
      status: 'error',
      code: 'USER_NOT_ACTIVE',
      message: 'User is not in active status.',
    });

    const response = await signIn();

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      code: 'USER_NOT_ACTIVE',
      message: AUTH_MESSAGES.userNotActive,
    });
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it.each([
    [401, 'AUTHENTICATION_ERROR'],
    [403, 'PERMISSION_DENIED'],
  ])('keeps the generic message for a %i %s', async (status, code) => {
    backendReplies(status, { status: 'error', code, message: 'backend detail' });

    const response = await signIn();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: AUTH_MESSAGES.invalidCredentials });
  });
});
