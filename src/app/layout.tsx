import type { Metadata } from 'next';
import './globals.css';
import { PRODUCT } from '@/lib/brand';

export const metadata: Metadata = {
  title: `${PRODUCT.name} — AI Story & Faceless Video Studio`,
  description: PRODUCT.shortDescription,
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
