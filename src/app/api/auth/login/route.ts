import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';
import { isMysqlConfigured, updateUserPasswordHash, verifyUserInMysql } from '@/lib/db/mysql';
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  needsPasswordRehash,
  verifyPassword,
} from '@/lib/security/password';
import {
  PASSWORD_RESET_GUIDANCE,
  PASSWORD_RESET_REQUIRED_CODE,
  isMysqlResetRequired,
  isPasswordResetRequired,
} from '@/lib/security/password-reset';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const isSupabaseConfigured = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return Boolean(url && url.trim() !== '' && !url.includes('your-project'));
};

const invalidCredentials = () =>
  NextResponse.json(
    { success: false, data: null, error: 'Invalid email or password' },
    { status: 401 }
  );

// Shown only after the presented password has been verified, so it
// reveals nothing to anyone who does not already hold the password.
const resetRequired = () =>
  NextResponse.json(
    {
      success: false,
      data: null,
      code: PASSWORD_RESET_REQUIRED_CODE,
      error: PASSWORD_RESET_GUIDANCE,
    },
    { status: 403 }
  );

const unavailable = () =>
  NextResponse.json(
    { success: false, data: null, error: 'Sign-in is temporarily unavailable.' },
    { status: 503 }
  );

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return invalidCredentials();
    }

    const { email, password } = result.data;

    // If MySQL is configured, verify user credentials in MySQL.
    if (isMysqlConfigured()) {
      try {
        const user = await verifyUserInMysql(email);
        const stored = user?.password ?? DUMMY_PASSWORD_HASH;
        const matches = await verifyPassword(password, stored);
        if (!user || !matches) {
          return invalidCredentials();
        }

        if (isMysqlResetRequired(user.password_reset_required)) {
          return resetRequired();
        }

        // Legacy plaintext row: upgrade to a scrypt hash now that the
        // password has been proven, then never compare plaintext again.
        if (needsPasswordRehash(stored)) {
          try {
            await updateUserPasswordHash(user.id, await hashPassword(password));
          } catch (err) {
            console.error('[Auth] Failed to rehash legacy password:', err);
          }
        }

        return NextResponse.json({
          success: true,
          data: {
            user: {
              id: user.id,
              email: user.email,
            },
          },
          error: null,
        });
      } catch (err) {
        console.error('[Auth] MySQL sign-in failed:', err);
        return unavailable();
      }
    }

    if (!isSupabaseConfigured()) {
      // Fail closed: no account backend, no sign-in. Never mock success.
      return unavailable();
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      if (error?.status === 429) {
        return NextResponse.json(
          {
            success: false,
            data: null,
            error: 'Too many attempts. Please try again later.',
          },
          { status: 429 }
        );
      }
      return invalidCredentials();
    }

    if (isPasswordResetRequired(data.user.app_metadata)) {
      // Do not leave a live session behind for a flagged account.
      await supabase.auth.signOut();
      return resetRequired();
    }

    return NextResponse.json({
      success: true,
      data: {
        user: {
          id: data.user.id,
          email: data.user.email,
        },
      },
      error: null,
    });
  } catch (err) {
    console.error('[Auth] Sign-in failed:', err);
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
