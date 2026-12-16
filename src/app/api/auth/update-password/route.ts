// Zreela API — Set a new password for the signed-in session
// Location: src/app/api/auth/update-password/route.ts
//
// Used by the /reset-password page after the auth callback has turned
// a recovery link into a session. Requires a verified session: without
// one this route refuses. After the update, every OTHER session for
// the account is signed out — a password reset should lock out anyone
// still holding the old credentials — while this session stays alive
// so the user lands straight back in their studio.

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { AUTH_UNAVAILABLE_MESSAGE, isSupabaseConfigured } from '@/lib/supabase/config';
import { z } from 'zod';
import { clientIp, ipRateLimit } from '@/lib/security/rate-limit';

const updatePasswordSchema = z.object({
  currentPassword: z.string().max(128).optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long')
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const result = updatePasswordSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { success: false, data: null, error: result.error.issues[0].message },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { success: false, data: null, error: AUTH_UNAVAILABLE_MESSAGE },
        { status: 503 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'This reset link is invalid or has expired. Request a new one.',
        },
        { status: 401 }
      );
    }

    const rate = ipRateLimit(`update-password-ip:${clientIp(request)}`, 10, 60 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, data: null, error: 'Too many attempts. Wait a while and try again.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    // A fresh recovery session (just exchanged from the emailed
    // link) may set a new password directly. An older session must
    // prove the current password first, so a stolen stale session
    // cannot lock the owner out (audit M8).
    const lastSignIn = user.last_sign_in_at ? new Date(user.last_sign_in_at).getTime() : 0;
    const freshSession = Date.now() - lastSignIn < 30 * 60_000;
    if (!freshSession) {
      const current = result.data.currentPassword;
      if (!current || !user.email) {
        return NextResponse.json(
          { success: false, data: null, error: 'Enter your current password to confirm this change, or request a fresh reset link.' },
          { status: 401 }
        );
      }
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: current,
      });
      if (verifyError) {
        return NextResponse.json(
          { success: false, data: null, error: 'That current password is not correct.' },
          { status: 401 }
        );
      }
    }

    const { password } = result.data;
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      console.error('Password update error:', error.message);
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'Could not update your password. Request a new reset link and try again.',
        },
        { status: 400 }
      );
    }

    // Best effort: end every other session for this account. Failure
    // here must not fail the reset itself.
    try {
      await supabase.auth.signOut({ scope: 'others' });
    } catch (signOutErr) {
      console.error('Sign-out of other sessions failed:', signOutErr);
    }

    return NextResponse.json({ success: true, data: null, error: null });
  } catch (err: unknown) {
    console.error('Update password error:', err);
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
