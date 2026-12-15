import type { NextConfig } from "next";

// Baseline response headers for every route. Clickjacking is covered by
// both frame-ancestors and X-Frame-Options.
//
// CSP rationale (tightened 2026-12-13, audit M1): Next's inline
// bootstrap scripts and the app's inline styles still require
// 'unsafe-inline' for script-src/style-src (no nonce plumbing yet —
// tracked as remaining work). Everything else is host-scoped:
// images/media only from this origin, the library photo host and
// this project's own storage; connections only to this origin and
// the account backend (https + wss). Google Fonts is loaded via a
// CSS @import in globals.css, so style-src/font-src additionally
// allow the two Google Fonts hosts. Google Tag Manager (container
// GTM-NC84HRMM, with GA4 inside it) is allowed in script-src,
// connect-src, img-src and frame-src (the noscript iframe).
// Objects are banned outright and forms may only post back to
// this origin.
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "").origin;
  } catch {
    return "";
  }
})();
const supabaseWs = supabaseOrigin.replace(/^https:/, "wss:");
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  `img-src 'self' data: blob: https://images.unsplash.com https://www.googletagmanager.com https://www.google-analytics.com ${supabaseOrigin}`.trim(),
  `media-src 'self' blob: ${supabaseOrigin}`.trim(),
  `connect-src 'self' ${supabaseOrigin} ${supabaseWs} https://*.ingest.sentry.io https://*.ingest.de.sentry.io https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com`.trim(),
  "font-src 'self' data: https://fonts.gstatic.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-src https://www.googletagmanager.com",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      {
        source: "/viral-reels",
        destination: "/short-clips",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
