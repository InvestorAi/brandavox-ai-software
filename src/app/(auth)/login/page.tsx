'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Mail, Lock, Loader2, ArrowRight, Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';

const UNAVAILABLE_MESSAGE = 'Sign-in is not available yet — Zreela accounts are launching soon.';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginInputs = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isSupabaseConfigured = () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    return url && url.trim() !== '' && !url.includes('your-project');
  };

  // Accounts are only real when the backend is configured. When it is
  // not, the page says so plainly and the form stays disabled — there
  // is no demo sign-in.
  const configured = Boolean(isSupabaseConfigured());

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInputs>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginInputs) => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!result.success) {
        setError(result.error || 'Invalid credentials');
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
        {/* Decorative Grid or background pattern */}
        <div className="absolute inset-0 opacity-10 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:24px_24px]" />
        
        {/* Top Header */}
        <div className="relative flex items-center gap-3">
          <span className="logo-chip logo-chip-lg">
            <img src="/brand/zreela-lockup.png" alt="Zreela — Write. Create. Post." className="logo-animated w-72 max-w-full h-auto" />
          </span>
        </div>

        {/* Brand Core Message */}
        <div className="relative max-w-xl my-auto">
          <div className="w-12 h-1 bg-accent mb-8" />
          <h1 className="font-display text-5xl font-bold leading-tight tracking-tight text-text-primary mb-6">
            The Studio Where Stories Become Films.
          </h1>
          <p className="text-lg text-text-muted leading-relaxed font-sans">
            Zreela takes a story from a single idea to a finished video — script, storyboard, voice and render — in one workspace built for storytellers and faceless channels.
          </p>
        </div>

        {/* Footer info */}
        <div className="relative flex justify-between text-xs text-text-muted font-mono">
          <span>SYSTEM VERSION: 2.0.0</span>
          <span>EST. 2026</span>
        </div>
      </div>

      {/* Right Pane - Form Panel */}
      <div className="w-full lg:w-2/5 flex flex-col justify-center px-6 md:px-16 lg:px-24">
        {/* Mobile Header (Visible only on small screens) */}
        <div className="lg:hidden flex items-center gap-3 mb-12">
          <span className="logo-chip">
            <img src="/brand/zreela-lockup-plain.png" alt="Zreela" className="h-9 w-auto" />
          </span>
        </div>

        <div className="w-full max-w-md mx-auto">
          {/* Section title */}
          <div className="mb-10">
            <h2 className="font-display text-3xl font-semibold text-text-primary mb-2">Your Studio</h2>
            <p className="text-text-muted font-sans text-sm">Sign in to your story workspace.</p>
          </div>

          {/* Form container */}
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

            {/* Email Field */}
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

            {/* Password Field */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-text-muted font-sans uppercase tracking-wider block">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-accent hover:text-accent-hover font-sans hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted">
                <Lock className="h-4 w-4" />
              </span>
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                {...register('password')}
                className="w-full pl-10 pr-12 py-3 bg-surface border border-border-custom text-text-primary rounded-badge font-sans text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors placeholder:text-text-muted/50"
                placeholder="••••••••"
                disabled={loading || !configured}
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

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || !configured}
              className="w-full bg-accent hover:bg-accent-hover text-white py-3 px-4 rounded-badge font-sans font-medium text-sm flex items-center justify-center gap-2 transition-colors duration-150 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Entering your studio...</span>
                </>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Switch to Register */}
          <p className="text-center text-sm text-text-muted mt-10 font-sans">
            New to Zreela?{' '}
            <Link href="/register" className="text-accent hover:text-accent-hover font-semibold hover:underline">
              Create workspace
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
