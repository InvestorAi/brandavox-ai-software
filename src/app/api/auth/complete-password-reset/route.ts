// Set a new password and clear any force-reset flag, server-side.
// Called by /reset-password in a recovery or authenticated session.
// The new password is supplied in this request and set through the
// service role together with the flag, so the flag can never be
// cleared without the password actually being rotated in the same
// operation. A caller can only ever change their own account: the
// session user is verified first and its id is the only target.
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { isPasswordResetRequired } from '@/lib/security/password-reset';
import { z } from 'zod';

const completeSchema = z.object({
  password: z.string().min(8).max(128),
});

const unavailable = () =>
  NextResponse.json(
    { success: false, data: null, error: 'Password reset is temporarily unavailable.' },
    { status: 503 }
  );

export async function POST(request: NextRequest) {
  try {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return unavailable();
    }
    const body = await request.json().catch(() => null);
    const result = completeSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'Please choose a password of at least 8 characters.',
        },
        { status: 400 }
      );
    }
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { success: false, data: null, error: 'Please sign in and try again.' },
        { status: 401 }
      );
    }
    const wasFlagged = isPasswordResetRequired(user.app_metadata);
    const service = createServiceClient();
    const { error } = await service.auth.admin.updateUserById(user.id, {
      password: result.data.password,
      app_metadata: { ...user.app_metadata, password_reset_required: false },
    });
    if (error) {
      console.error('[Auth] Password reset completion failed:', error.message);
      return unavailable();
    }
    return NextResponse.json({
      success: true,
      data: { cleared: wasFlagged },
      error: null,
    });
  } catch (err) {
    console.error('[Auth] Password reset completion failed:', err);
    return unavailable();
  }
}
