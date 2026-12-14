// Builds the Content-Security-Policy for a request.
//
// In development Next.js's HMR / React Refresh requires 'unsafe-eval' and
// inline scripts, so the policy is relaxed.
//
// In production we drop both 'unsafe-eval' and 'unsafe-inline' and use a
// per-request nonce plus 'strict-dynamic'. Next still emits inline scripts on
// every request (the streamed RSC payload via self.__next_f and the hydration
// runtime) — these are unavoidable framework output, not ours. We can't use
// 'unsafe-inline' (that would also allow attacker-injected scripts) and we
// can't hash them (the content changes per request), so the nonce is what lets
// Next's own inline + chunk scripts run while injected scripts are blocked.
// The nonce is propagated to Next via the request header set in proxy.ts; pages must be
// dynamically rendered for it to be applied (see `dynamic` in app/layout.tsx).
//
// Third-party libraries that inject their own unnonced <style> tags at
// runtime (e.g. sonner's toast layer) won't get a pass here — import their
// static stylesheet instead (see `sonner/dist/styles.css` in app/layout.tsx)
// rather than loosening this policy.
/**
 * Origins whose images the browser may load, from IMG_SRC_ORIGINS (space or comma separated).
 * For images served straight from object storage by a presigned link, such as the farmer's
 * registry photo: the link carries its own signature, so it can't go through the /api/files proxy.
 * Anything that isn't an https origin is ignored.
 */
function imageOrigins(): string[] {
  const origins = new Set<string>();
  for (const raw of (process.env.IMG_SRC_ORIGINS ?? '').split(/[\s,]+/)) {
    if (!raw) continue;
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:') origins.add(url.origin);
    } catch {
      // Not a URL: skip it rather than loosen the policy.
    }
  }
  return [...origins];
}

export function buildCsp(nonce: string): string {
  const isProd = process.env.NODE_ENV === 'production';
  const apiBaseUrl = process.env.API_BASE_URL ?? '';

  const scriptSrc = isProd
    ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`
    : "script-src 'self' 'unsafe-eval' 'unsafe-inline'";

  const styleSrc = isProd
    ? `style-src 'self' 'nonce-${nonce}'`
    : "style-src 'self' 'unsafe-inline'";

  return [
    "default-src 'self'",
    scriptSrc,
    styleSrc,
    "object-src 'none'",
    // The KYC document preview frames a blob: URL (ViewDocumentModal); without
    // this, frame-src falls back to default-src 'self' and the browser refuses it.
    "frame-src 'self' blob:",
    ["img-src 'self' data: blob:", ...imageOrigins()].join(' '),
    `connect-src 'self' ${apiBaseUrl}`.trim(),
    "font-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}
