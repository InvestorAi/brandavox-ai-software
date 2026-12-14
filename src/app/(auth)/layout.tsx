import React from 'react';
import ThemeToggle from '@/components/ThemeToggle';

// Auth surfaces follow the site theme (light by default on first
// visit, saved choice respected — see root layout). The toggle sits
// fixed top-right so dark mode is reachable here too.
export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <div className="fixed top-4 right-4 z-50">
        <ThemeToggle />
      </div>
      {children}
    </>
  );
}
