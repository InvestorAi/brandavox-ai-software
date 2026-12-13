'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Lock, Loader2, ArrowRight, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import Link from 'next/link';

const resetSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Password must contain a letter')
      .regex(/[0-9]/, 'Password must contain a number'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetInputs = z.infer<typeof resetSchema>;

type SessionState = 'checking' | 'ready' | 'missing';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [sessionState, setSessionState] = useState<SessionState>('checking');

  // This page is only useful with the recovery session the auth
  // callback created from the emailed link. Without one, the link was
  // invalid, expired, or opened on a different device — say so plainly
  // and point back to requesting a fresh link.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Auth cookies are HttpOnly; ask the server whether the
        // recovery session exists instead of reading it in JS.
        const res = await fetch('/api/auth/session');
        const json = await res.json().catch(() => null);
        if (!cancelled) setSessionState(json?.data?.authenticated ? 'ready' : 'missing');
      } catch {
        if (!cancelled) setSessionState('missing');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetInputs>({
    resolver: zodResolver(resetSchema),
  });

  const onSubmit = async (data: ResetInputs) => {
    setLoading(true);
    setError(null);
    const { password } = data;

    try {
      const response = await fetch('/api/auth/update-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        setError(result?.error || 'Could not update your password. Please try again.');
        setLoading(false);
        return;
      }

      router.push('/overview');
      router.refresh();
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
            <h2 className="font-display text-3xl font-semibold text-text-primary mb-2">Set a New Password</h2>
            <p className="text-text-muted font-sans text-sm">
              Choose a new password for your workspace.
            </p>
          </div>

          {sessionState === 'checking' && (
            <div className="flex items-center gap-3 text-text-muted font-sans text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Checking your reset link...</span>
            </div>
          )}

          {sessionState === 'missing' && (
            <div className="space-y-6">
              <div className="p-4 bg-red-950/30 border border-red-500/20 text-red-400 text-sm rounded-md font-sans flex gap-3">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                <span>
                  This reset link is invalid or has expired — or it was opened on a different
                  device than the one that requested it. Request a fresh link and open it here.
                </span>
              </div>
              <Link
                href="/forgot-password"
                className="inline-flex items-center gap-2 text-sm text-accent hover:text-accent-hover font-sans hover:underline"
              >
                <span>Request a new reset link</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}

          {sessionState === 'ready' && (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              {error && (
                <div className="p-4 bg-red-950/30 border border-red-500/20 text-red-400 text-sm rounded-md font-sans">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                  New Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    {...register('password')}
                    className="w-full pl-10 pr-12 py-3 bg-surface border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors placeholder:text-text-muted/50"
                    placeholder="••••••••"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-red-500 mt-1 font-sans">{errors.password.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                  Confirm New Password
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    {...register('confirmPassword')}
                    className="w-full pl-10 pr-4 py-3 bg-surface border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors placeholder:text-text-muted/50"
                    placeholder="••••••••"
                    disabled={loading}
                  />
                </div>
                {errors.confirmPassword && (
                  <p className="text-xs text-red-500 mt-1 font-sans">{errors.confirmPassword.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-accent hover:bg-accent-hover text-white py-3 px-4 rounded-badge font-sans font-medium text-sm flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <>
                    <span>Set New Password</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
