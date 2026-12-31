// @vitest-environment node
import { __resetRateLimitsForTests } from '@/lib/rateLimit';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { POST } from './route';

const ORIGIN = 'http://localhost:3000';

const post = (body: string, origin = ORIGIN) =>
  POST(
    new Request(`${ORIGIN}/api/locale`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', origin, host: 'localhost:3000' },
      body,
    })
  );

afterEach(() => {
  __resetRateLimitsForTests();
  vi.restoreAllMocks();
});

describe('POST /api/locale', () => {
  it('remembers a supported language in a cookie scripts cannot read', async () => {
    const response = await post('{"locale":"am"}');

    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toMatch(/oan_locale=am;.*HttpOnly/i);
  });

  it('refuses a language without a catalog', async () => {
    const response = await post('{"locale":"ar"}');

    expect(response.status).toBe(400);
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('refuses a body that is not JSON, and logs it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect((await post('not json')).status).toBe(400);
    expect(log).toHaveBeenCalled();
  });

  it('refuses a request from another site', async () => {
    expect((await post('{"locale":"am"}', 'https://elsewhere.example')).status).toBe(403);
  });

  it('limits how often one client may ask', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (let i = 0; i < 30; i += 1) await post('{"locale":"am"}');

    expect((await post('{"locale":"am"}')).status).toBe(429);
  });
});
