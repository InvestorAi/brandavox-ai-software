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
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full dark antialiased">
      <body className="min-h-full flex flex-col bg-background text-text-primary">
        {children}
      </body>
    </html>
  );
}
