import type { NextConfig } from "next";

// Baseline response headers for every route. Clickjacking is covered
// by both frame-ancestors (in the CSP) and X-Frame-Options.
//
// Content-Security-Policy is deliberately NOT set here: it carries a
// per-request nonce and is set by src/proxy.ts. A second static CSP
// header from here would be intersected with the nonce policy by
// browsers and block the app's own scripts.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    // microphone=(self): the voice-cloning page records in-browser.
    value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()",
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
