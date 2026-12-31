import { describe, expect, it } from 'vitest';
import { LOGIN_OPTION_COOKIE, readLoginOption } from './iamSession';

function readerWith(value: unknown) {
  const encoded = typeof value === 'string' ? value : JSON.stringify(value);
  return {
    cookies: {
      get: (name: string) => (name === LOGIN_OPTION_COOKIE ? { value: encoded } : undefined),
    },
  };
}

describe('readLoginOption', () => {
  it('parses valid key, cookie_prefix, home, and routes', () => {
    const option = readLoginOption(
      readerWith({
        key: 'partner',
        cookie_prefix: 'partner-',
        home: '/leads',
        routes: ['/leads', '/dashboard'],
      })
    );
    expect(option).toEqual({
      key: 'partner',
      cookiePrefix: 'partner-',
      home: '/leads',
      routes: ['/leads', '/dashboard'],
    });
  });

  it('drops non-path home and route entries', () => {
    const option = readLoginOption(
      readerWith({
        key: 'agent',
        cookie_prefix: 'agent-',
        home: 'https://evil.example/leads',
        routes: ['/leads', 'relative', 123, 'http://evil.example'],
      })
    );
    expect(option).toEqual({
      key: 'agent',
      cookiePrefix: 'agent-',
      routes: ['/leads'],
    });
  });

  it('returns null for invalid key, cookie_prefix, or malformed JSON', () => {
    expect(readLoginOption(readerWith({ key: 'BAD KEY', cookie_prefix: 'a-' }))).toBeNull();
    expect(readLoginOption(readerWith({ key: 'agent', cookie_prefix: 'bad prefix!' }))).toBeNull();
    expect(readLoginOption(readerWith('{not-json'))).toBeNull();
  });
});
