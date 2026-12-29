'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Lock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Please choose a password of at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match. Please check and try again.');
      return;
    }
    setLoading(true);
    try {
      // The server sets the new password and clears any force-reset
      // flag in one operation, so the flag cannot clear without the
      // password actually changing. Only continue on success.
      const response = await fetch('/api/auth/complete-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      }).catch(() => null);
      const result = response ? await response.json().catch(() => null) : null;
      if (!response?.ok || !result?.success) {
        setError(
          result?.error ||
            'This reset link could not be used. Please request a new one.'
        );
        setLoading(false);
        return;
      }
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    } catch {
      setError('This reset link could not be used. Please request a new one.');
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background text-text-primary">
      <div className="w-full flex flex-col justify-center px-6 md:px-16">
        <div className="w-full max-w-md mx-auto">
          <div className="mb-10">
            <h1 className="font-display text-3xl font-semibold text-text-primary mb-2">Set a new password</h1>
            <p className="text-text-muted font-sans text-sm">
              Choose a password only you know. You will sign in again with it.
            </p>
          </div>
          <form onSubmit={onSubmit} className="space-y-6">
            {error && (
              <div className="p-4 bg-red-950/30 border border-red-500/20 text-red-400 text-sm rounded-md font-sans">{error}</div>
            )}
            <div className="space-y-2">
              <label htmlFor="password" className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                New Password
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-surface border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  disabled={loading}
                />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="confirm" className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                Confirm New Password
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                  <Lock className="h-4 w-4" />
                </span>
                <input
                  id="confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-surface border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  disabled={loading}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-accent hover:bg-accent-hover text-white py-3 px-4 rounded-badge font-sans font-medium text-sm flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>Set new password</span>
            </button>
          </form>
          <p className="text-center text-sm text-text-muted mt-10 font-sans">
            Link expired?{' '}
            <Link href="/forgot-password" className="text-accent hover:text-accent-hover font-semibold hover:underline">
              Request a new reset link
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
