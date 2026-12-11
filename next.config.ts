import type { NextConfig } from "next";

// Baseline response headers for every route. Clickjacking is covered by
// both frame-ancestors and X-Frame-Options.
//
// CSP rationale: Next's inline bootstrap scripts and the app's inline styles
// require 'unsafe-inline' for script-src/style-src (no nonce plumbing yet).
// Generated images/media are served over https (Supabase storage,
// Pollinations), so img-src/media-src allow https: plus data:/blob: for
// client-side previews. The browser client talks to Supabase over https and
// wss (realtime), hence connect-src https: wss:. Google Fonts is loaded via
// a CSS @import in globals.css, so style-src/font-src additionally allow the
// two Google Fonts hosts. Everything else defaults to 'self'; objects are
// banned outright and forms may only post back to this origin.
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "connect-src 'self' https: wss:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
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
