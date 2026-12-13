// Zreela API — Request a password reset email
// Location: src/app/api/auth/forgot-password/route.ts
//
// The response is deliberately identical whether or not an account
// exists for the email: this route must never reveal which emails are
// registered. Supabase sends the reset email itself; its link lands on
// /api/auth/callback, which exchanges the recovery code for a session
// and forwards to /reset-password to set the new password.

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { AUTH_UNAVAILABLE_MESSAGE, isSupabaseConfigured } from '@/lib/supabase/config';
import { z } from 'zod';
import { clientIp, ipRateLimit } from '@/lib/security/rate-limit';

const forgotSchema = z.object({
  email: z.string().email('Invalid email address').max(254),
});

const NEUTRAL_MESSAGE =
  'If an account exists for that email, a password reset link is on its way.';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const result = forgotSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { success: false, data: null, error: result.error.errors[0].message },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { success: false, data: null, error: AUTH_UNAVAILABLE_MESSAGE },
        { status: 503 }
      );
    }

    const { email } = result.data;
    // Throttle reset-email abuse without changing the neutral
    // response: over the limit we simply do not send.
    const rate = ipRateLimit(`forgot-ip:${clientIp(request)}`, 5, 60 * 60_000);
    const byEmail = ipRateLimit(`forgot-acct:${email.toLowerCase()}`, 3, 60 * 60_000);
    if (!rate.allowed || !byEmail.allowed) {
      return NextResponse.json({
        success: true,
        data: { message: NEUTRAL_MESSAGE },
        error: null,
      });
    }
    // Reset links only ever point at Zreela's own hosts, never at a
    // caller-supplied origin (audit M8).
    const requestOrigin = new URL(request.url).origin;
    const allowedOrigins = [
      'https://zreela.brandavox.com',
      'https://zreela.vercel.app',
      'http://localhost:3000',
    ];
    const origin = allowedOrigins.includes(requestOrigin)
      ? requestOrigin
      : 'https://zreela.brandavox.com';
    const supabase = await createClient();

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/api/auth/callback?next=/reset-password`,
    });

    if (error) {
      // Logged server-side only. The caller still gets the neutral
      // response: a send failure (unknown email, provider throttle)
      // must look exactly like success from the outside.
      console.error('Password reset request error:', error.message);
    }

    return NextResponse.json({
      success: true,
      data: { message: NEUTRAL_MESSAGE },
      error: null,
    });
  } catch (err: unknown) {
    console.error('Forgot password error:', err);
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: 'An internal server error occurred',
      },
      { status: 500 }
    );
  }
}
