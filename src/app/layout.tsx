import type { Metadata, Viewport } from 'next';
import './globals.css';
import { PRODUCT } from '@/lib/brand';
import { SITE_URL, SITE_DESCRIPTION } from '@/lib/site';

const homeTitle = `${PRODUCT.name} — AI Story & Faceless Video Studio`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: homeTitle,
    template: `%s | ${PRODUCT.name}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: PRODUCT.name,
  authors: [{ name: PRODUCT.parentName }],
  creator: PRODUCT.parentName,
  publisher: PRODUCT.parentName,
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: PRODUCT.name,
    title: homeTitle,
    description: SITE_DESCRIPTION,
    url: '/',
    locale: 'en',
  },
  twitter: {
    card: 'summary',
    title: homeTitle,
    description: SITE_DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#020617' },
    { media: '(prefers-color-scheme: light)', color: '#f8faff' },
  ],
};

// Pre-paint theme script: applies the visitor's stored theme to
// <html data-theme> before anything renders, so there is no flash of
// the wrong theme. Light is the default on first visit (owner
// correction 2026-12-14); a saved choice is always respected.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('zreela-theme');if(t!=='light'&&t!=='dark'){t='light';}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme='light';}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="light" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-background text-text-primary">
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
