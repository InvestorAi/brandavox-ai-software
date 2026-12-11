// Env-gated Sentry wiring. Disabled (no-op) unless SENTRY_DSN /
// NEXT_PUBLIC_SENTRY_DSN is set AND @sentry/nextjs is installed.
// Owner activation: npm i @sentry/nextjs, create a free project at
// sentry.io, copy the DSN, set it in the host env (Vercel/Render).
export async function initSentry() {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return false;
  try {
    // @ts-ignore optional dependency, installed at activation time
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({ dsn, tracesSampleRate: 0.1 });
    return true;
  } catch {
    return false;
  }
}
export async function captureError(err: unknown) {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  try {
    // @ts-ignore optional dependency
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(err);
  } catch { /* monitoring must never break the app */ }
}
