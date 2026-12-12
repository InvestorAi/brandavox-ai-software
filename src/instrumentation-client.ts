// Env-gated Sentry wiring (browser). No-op unless
// NEXT_PUBLIC_SENTRY_DSN is set at build time.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  import("@sentry/nextjs")
    .then((Sentry) => {
      Sentry.init({ dsn, tracesSampleRate: 0.1, environment: process.env.NODE_ENV });
    })
    .catch(() => {
      /* monitoring must never break the app */
    });
}

export function onRouterTransitionStart(
  href: string,
  navigationType: "push" | "replace" | "traverse",
) {
  if (!dsn) return;
  import("@sentry/nextjs")
    .then((Sentry) => {
      Sentry.captureRouterTransitionStart(href, navigationType);
    })
    .catch(() => {
      /* monitoring must never break the app */
    });
}
