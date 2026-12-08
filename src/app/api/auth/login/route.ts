// Zreela API — Sign in
// Location: src/app/api/auth/login/route.ts
//
// Real sign-in only: credentials are verified by the account backend
// (Supabase Auth), which hashes and compares passwords server-side.
// There is no alternate credential store and no mock success path —
// when the backend is not configured this route refuses plainly.

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { AUTH_UNAVAILABLE_MESSAGE, isSupabaseConfigured } from '@/lib/supabase/config';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: result.error.errors[0].message,
        },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { success: false, data: null, error: AUTH_UNAVAILABLE_MESSAGE },
        { status: 503 }
      );
    }

    const { email, password } = result.data;
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      // One plain message for every credential failure — never reveal
      // whether the email exists or the password was wrong.
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'Invalid email or password',
        },
        { status: 401 }
      );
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
  } catch (err: unknown) {
    console.error('Sign-in error:', err);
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
