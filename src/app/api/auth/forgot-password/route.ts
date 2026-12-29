// Request a password reset email (neutral response).
// The response is identical whether or not an account exists, and
// whether or not sending succeeded, so this route never reveals
// which emails are registered.
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';
import { FORGOT_PASSWORD_NEUTRAL_MESSAGE } from '@/lib/security/password-reset';

const forgotSchema = z.object({
  email: z.string().email().max(254),
});

const isSupabaseConfigured = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return Boolean(url && url.trim() !== '' && !url.includes('your-project'));
};

// Small in-memory brake on reset-email abuse. Over the limit we
// simply do not send; the neutral response never changes.
const attempts = new Map<string, { count: number; resetAt: number }>();
function throttled(key: string, limit: number): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + 60 * 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

const neutral = () =>
  NextResponse.json({
    success: true,
    data: { message: FORGOT_PASSWORD_NEUTRAL_MESSAGE },
    error: null,
  });

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const result = forgotSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { success: false, data: null, error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { success: false, data: null, error: 'Password reset is temporarily unavailable.' },
        { status: 503 }
      );
    }

    const { email } = result.data;
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    if (throttled(`ip:${ip}`, 5) || throttled(`acct:${email.toLowerCase()}`, 3)) {
      return neutral();
    }

    // Reset links only ever point at this app's own hosts, never at a
    // caller-supplied origin.
    const requestOrigin = new URL(request.url).origin;
    const allowedOrigins = [
      'https://brandavox-ai-software.vercel.app',
      'http://localhost:3000',
    ];
    const origin = allowedOrigins.includes(requestOrigin)
      ? requestOrigin
      : 'https://brandavox-ai-software.vercel.app';

    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/api/auth/callback?next=/reset-password`,
    });
    if (error) {
      // Server-side only; caller still gets the neutral response.
      console.error('[Auth] Password reset request failed:', error.message);
    }
    return neutral();
  } catch (err) {
    console.error('[Auth] Password reset request failed:', err);
    return neutral();
  }
}
