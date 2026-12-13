// Zreela — bounded server-side fetching of remote images.
// Location: src/lib/security/fetch-guard.ts
//
// Several routes fetch image bytes server-side (storyboard stock,
// generation results, render stills, image download). The audit
// (2026-12-13, H1/M4) found size checks happening only after the
// whole body was buffered and redirects followed to arbitrary
// hosts — a bandwidth/SSRF lever. This helper streams the body
// with a hard byte cap, refuses redirects unless the caller opts
// in for a fixed provider host it constructed itself, and can
// require an image content type.

export interface BoundedFetchOptions {
  timeoutMs: number;
  maxBytes: number;
  headers?: Record<string, string>;
  /** Only for URLs this server constructed against a fixed host. */
  followRedirects?: boolean;
  requireImageContentType?: boolean;
}

export interface BoundedFetchResult {
  bytes: Buffer;
  contentType: string;
  status: number;
}

/** Fetch a URL and return its body, or null on any refusal/failure. */
export async function fetchBytesBounded(
  url: string,
  options: BoundedFetchOptions
): Promise<BoundedFetchResult | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(options.timeoutMs),
      headers: options.headers,
      redirect: options.followRedirects ? 'follow' : 'error',
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok) {
      // Drain a bounded slice so error bodies cannot be used to
      // stream unbounded data at us either.
      await res.body?.cancel().catch(() => undefined);
      return { bytes: Buffer.alloc(0), contentType, status: res.status };
    }
    if (options.requireImageContentType && !contentType.startsWith('image/')) {
      await res.body?.cancel().catch(() => undefined);
      return null;
    }
    const declared = Number(res.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > options.maxBytes) {
      await res.body?.cancel().catch(() => undefined);
      return null;
    }
    if (!res.body) return null;
    const reader = res.body.getReader();
    const chunks: Buffer[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > options.maxBytes) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(Buffer.from(value));
    }
    if (total === 0) return null;
    return { bytes: Buffer.concat(chunks), contentType, status: res.status };
  } catch {
    return null;
  }
}

/**
 * A stock-image URL from a search result is untrusted input: it
 * must be https, carry no credentials, and point at a public
 * hostname — never an IP literal, localhost, or an internal suffix.
 */
export function isPublicHttpsUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (!host.includes('.')) return false;
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }
  // IP literals (v4 or v6) are never legitimate stock hosts.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return false;
  return true;
}
