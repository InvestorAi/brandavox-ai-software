'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Mail, Loader2, ArrowRight, ArrowLeft, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';

const UNAVAILABLE_MESSAGE = 'Sign-in is not available yet — Zreela accounts are launching soon.';

const forgotSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

type ForgotInputs = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const isSupabaseConfigured = () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    return url && url.trim() !== '' && !url.includes('your-project');
  };

  const configured = Boolean(isSupabaseConfigured());

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotInputs>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (data: ForgotInputs) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        setError(result?.error || 'Could not send the reset email. Please try again.');
        setLoading(false);
        return;
      }

      // Same confirmation whatever the account state — the page never
      // reveals whether the email is registered.
      setSent(true);
      setLoading(false);
    } catch (err) {
      setError('An unexpected error occurred. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background text-text-primary">
      {/* Left Pane - Brand Panel (Hidden on mobile) */}
      <div className="hidden lg:flex lg:w-3/5 bg-surface relative flex-col justify-between p-16 border-r border-border-custom overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:24px_24px]" />

        <div className="relative flex items-center gap-3">
          <span className="logo-chip logo-chip-lg">
            <img src="/brand/zreela-lockup.png" alt="Zreela — Write. Create. Post." className="logo-animated w-72 max-w-full h-auto" />
          </span>
        </div>

        <div className="relative max-w-xl my-auto">
          <div className="w-12 h-1 bg-accent mb-8" />
          <h1 className="font-display text-5xl font-bold leading-tight tracking-tight text-text-primary mb-6">
            The Studio Where Stories Become Films.
          </h1>
          <p className="text-lg text-text-muted leading-relaxed font-sans">
            Zreela takes a story from a single idea to a finished video — script, storyboard, voice and render — in one workspace built for storytellers and faceless channels.
          </p>
        </div>

        <div className="relative flex justify-between text-xs text-text-muted font-mono">
          <span>SYSTEM VERSION: 2.0.0</span>
          <span>EST. 2026</span>
        </div>
      </div>

      {/* Right Pane - Form Panel */}
      <div className="w-full lg:w-2/5 flex flex-col justify-center px-6 md:px-16 lg:px-24">
        <div className="lg:hidden flex items-center gap-3 mb-12">
          <span className="logo-chip">
            <img src="/brand/zreela-lockup-plain.png" alt="Zreela" className="h-9 w-auto" />
          </span>
        </div>

        <div className="w-full max-w-md mx-auto">
          <div className="mb-10">
            <h2 className="font-display text-3xl font-semibold text-text-primary mb-2">Reset Your Password</h2>
            <p className="text-text-muted font-sans text-sm">
              Enter your workspace email and we will send you a link to set a new password.
            </p>
          </div>

          {sent ? (
            <div className="space-y-6">
              <div className="p-4 bg-emerald-950/30 border border-emerald-500/20 text-emerald-300 text-sm rounded-md font-sans flex gap-3">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>
                  If an account exists for that email, a password reset link is on its way.
                  Open it on this device to set your new password.
                </span>
              </div>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 text-sm text-accent hover:text-accent-hover font-sans hover:underline"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              {!configured && (
                <div className="p-4 bg-amber-950/30 border border-amber-500/20 text-amber-300 text-sm rounded-md font-sans">
                  {UNAVAILABLE_MESSAGE}
                </div>
              )}
              {error && (
                <div className="p-4 bg-red-950/30 border border-red-500/20 text-red-400 text-sm rounded-md font-sans">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                  Workspace Email
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                    <Mail className="h-4 w-4" />
                  </span>
                  <input
                    type="email"
                    autoComplete="email"
                    {...register('email')}
                    className="w-full pl-10 pr-4 py-3 bg-surface border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors placeholder:text-text-muted/50"
                    placeholder="name@agency.com"
                    disabled={loading || !configured}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-red-500 mt-1 font-sans">{errors.email.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || !configured}
                className="w-full bg-accent hover:bg-accent-hover text-white py-3 px-4 rounded-badge font-sans font-medium text-sm flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <span>Send Reset Link</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <p className="text-center text-sm text-text-muted font-sans">
                Remembered it?{' '}
                <Link href="/login" className="text-accent hover:text-accent-hover font-semibold hover:underline">
                  Back to sign in
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
