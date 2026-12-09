import { describe, expect, it } from 'vitest';
import { buildCsp } from './csp';

describe('buildCsp', () => {
  const directive = (csp: string, name: string) =>
    csp.split('; ').find((d) => d.startsWith(`${name} `));

  it('lets the document preview frame a blob: URL and same-origin pages', () => {
    expect(directive(buildCsp('abc'), 'frame-src')).toBe("frame-src 'self' blob:");
  });

  it('keeps plugins and embedding of this app locked down', () => {
    const csp = buildCsp('abc');
    expect(directive(csp, 'object-src')).toBe("object-src 'none'");
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'");
  });
});
