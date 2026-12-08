'use client';

// ThemeToggle — sun/moon switch for the site's light/dark themes.
// The actual theme is applied pre-paint by the inline script in the
// root layout (localStorage 'zreela-theme', else the visitor's
// prefers-color-scheme; dark by default). This button flips the
// data-theme attribute on <html> and persists the choice. Both icons
// are rendered and CSS shows the one matching the active theme, so
// the button is correct before hydration and never needs state.

import { Moon, Sun } from 'lucide-react';

export default function ThemeToggle() {
  const toggle = () => {
    const next =
      document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('zreela-theme', next);
    } catch {
      // Storage unavailable (private mode): the choice applies to
      // this page only.
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle light and dark theme"
      title="Toggle light and dark theme"
      className="w-9 h-9 shrink-0 flex items-center justify-center rounded-badge border border-border-custom text-text-muted hover:text-text-primary hover:border-accent/50 transition-colors cursor-pointer"
    >
      <Sun className="theme-icon-sun w-4 h-4" />
      <Moon className="theme-icon-moon w-4 h-4" />
    </button>
  );
}
