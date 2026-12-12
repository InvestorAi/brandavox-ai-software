// Env-gated Sentry wiring (server + edge). No-op unless SENTRY_DSN or
// NEXT_PUBLIC_SENTRY_DSN is set in the host environment. The SDK is
// loaded dynamically so a missing DSN means zero runtime cost and
// monitoring can never break boot.
export async function register() {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({ dsn, tracesSampleRate: 0.1, environment: process.env.NODE_ENV });
  } catch {
    /* monitoring must never break the app */
  }
}

export async function onRequestError(
  error: unknown,
  request: { path: string; method: string; headers: Record<string, string> },
  context: { routerKind: string; routePath: string; routeType: string },
) {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureRequestError(
      error,
      request as never,
      context as never,
    );
  } catch {
    /* monitoring must never break the app */
  }
}
