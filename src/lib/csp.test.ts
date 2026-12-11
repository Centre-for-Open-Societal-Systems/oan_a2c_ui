import { afterEach, describe, expect, it } from 'vitest';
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

  describe('img-src', () => {
    const previous = process.env.IMG_SRC_ORIGINS;
    afterEach(() => {
      if (previous === undefined) delete process.env.IMG_SRC_ORIGINS;
      else process.env.IMG_SRC_ORIGINS = previous;
    });

    it('stays same-origin when no image origins are configured', () => {
      delete process.env.IMG_SRC_ORIGINS;
      expect(directive(buildCsp('abc'), 'img-src')).toBe("img-src 'self' data: blob:");
    });

    it('allows the configured https origins and ignores anything else', () => {
      process.env.IMG_SRC_ORIGINS = 'https://garage.example.com/documents/x?sig=1, http://insecure.example.com nonsense';
      expect(directive(buildCsp('abc'), 'img-src')).toBe(
        "img-src 'self' data: blob: https://garage.example.com",
      );
    });
  });
});
