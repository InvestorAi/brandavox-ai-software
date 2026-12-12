// Env-gated Sentry helper. Disabled (no-op) unless SENTRY_DSN /
// NEXT_PUBLIC_SENTRY_DSN is set in the host environment. Automatic
// capture is wired in src/instrumentation.ts (server) and
// src/instrumentation-client.ts (browser); this helper is for
// explicit capture in catch blocks.
export async function captureError(err: unknown) {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(err);
  } catch {
    /* monitoring must never break the app */
  }
}
