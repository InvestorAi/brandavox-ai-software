'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Loader2, Mail } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();
      if (!result.success) {
        setError(result.error || 'Password reset is temporarily unavailable.');
      } else {
        // Neutral by design: the same words whether or not an
        // account exists for this email.
        setMessage(result.data?.message || 'If an account exists for that email, a password reset link is on its way.');
      }
    } catch {
      setError('Password reset is temporarily unavailable.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background text-text-primary">
      <div className="w-full flex flex-col justify-center px-6 md:px-16">
        <div className="w-full max-w-md mx-auto">
          <div className="mb-10">
            <h1 className="font-display text-3xl font-semibold text-text-primary mb-2">Reset your password</h1>
            <p className="text-text-muted font-sans text-sm">
              Enter your workspace email and we will send a link to set a new password.
            </p>
          </div>
          <form onSubmit={onSubmit} className="space-y-6">
            {message && (
              <div className="p-4 bg-surface border border-border-custom text-text-primary text-sm rounded-md font-sans">{message}</div>
            )}
            {error && (
              <div className="p-4 bg-red-950/30 border border-red-500/20 text-red-400 text-sm rounded-md font-sans">{error}</div>
            )}
            <div className="space-y-2">
              <label htmlFor="email" className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                Workspace Email
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                  <Mail className="h-4 w-4" />
                </span>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-surface border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors placeholder:text-text-muted/50"
                  placeholder="name@agency.com"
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
              <span>Send reset link</span>
            </button>
          </form>
          <p className="text-center text-sm text-text-muted mt-10 font-sans">
            Remembered it?{' '}
            <Link href="/login" className="text-accent hover:text-accent-hover font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
