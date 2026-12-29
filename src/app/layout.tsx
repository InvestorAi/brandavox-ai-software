import type { Metadata } from 'next';
import { connection } from 'next/server';
import './globals.css';

export const metadata: Metadata = {
  title: 'Brandavox AI — All-in-one Creative & Marketing OS',
  description: 'Clean and simple workspace for social media managers, digital marketers, brand creators, and advertising teams.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Dynamic rendering on every page so the proxy's per-request CSP
  // nonce can be stamped on Next's inline scripts/styles (a static
  // page is built before any request exists, so it cannot carry a
  // nonce and would need 'unsafe-inline'). Trade-off: no static/CDN
  // page caching for this app.
  await connection();
  return (
    <html lang="en" className="h-full dark antialiased">
      <body className="min-h-full flex flex-col bg-background text-text-primary">
        {children}
      </body>
    </html>
  );
}
