// Zreela API — Create account (registration)
// Location: src/app/api/auth/register/route.ts
//
// Real registration only: the account is created by the account backend
// (Supabase Auth), which hashes the password server-side — the password
// is never stored or compared in plaintext anywhere in this codebase,
// and there is no alternate credential store. When the backend is not
// configured this route refuses plainly instead of returning a fake
// success.

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { AUTH_UNAVAILABLE_MESSAGE, isSupabaseConfigured } from '@/lib/supabase/config';
import { z } from 'zod';
import { clientIp, ipRateLimit } from '@/lib/security/rate-limit';

const registerSchema = z.object({
  email: z.string().email('Invalid email address').max(254),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long')
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(120),
  orgName: z.string().min(2, 'Organization name must be at least 2 characters').max(120),
  orgIndustry: z.string().min(2, 'Industry must be at least 2 characters').max(80),
  orgSize: z.string().min(1, 'Team size is required').max(20),
  // Accepted for client compatibility as the customer's requested
  // ladder id (src/config/pricing.ts). It is NOT written to
  // organizations.plan: paid plans activate only after confirmed
  // payment through the manual activation path, so every new
  // workspace starts on Free regardless of the requested plan.
  plan: z.enum(['free', 'starter', 'creator', 'studio', 'agency']),
});

const DISPOSABLE_DOMAINS = [
  'tempmail.com', 'mailinator.com', 'guerrillamail.com', '10minutemail.com',
  'sharklasers.com', 'yopmail.com', 'dispostable.com', 'getairmail.com',
  'burnemail.com', 'temp-mail.org', 'tempmailaddress.com'
];

async function sendWelcomeEmail(email: string, fullName: string) {
  try {
    // Primary route: Strasend, the owner's own email platform (owner
    // direction 2026-12-27: product emails should be from Strasend).
    // Sender is Zreela's platform identity on Strasend's verified
    // sending domain; auth mail already reaches Strasend through the
    // Supabase Send Email hook. Resend stays only as a legacy fallback
    // when no Strasend key is configured.
    const strasendKey = (process.env.STRASEND_API_KEY || '').trim();
    const resendKey = process.env.RESEND_API_KEY;
    if (!strasendKey && (!resendKey || resendKey.includes('your-'))) {
      // Mail provider not configured — registration still succeeds;
      // the welcome email is simply skipped.
      return;
    }

    const firstName = (fullName.split(' ')[0] || 'there')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    const subject = 'Welcome to Zreela!';
    const html = `
          <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 5px;">
            <div style="padding: 20px; color: #333; line-height: 1.6;">
              <h2 style="font-size: 20px; font-weight: bold; margin-top: 0; color: #111;">Hello ${firstName},</h2>
              <p>Welcome to <strong>Zreela</strong> — the studio where stories become films. Your workspace is ready: take a story from a single idea to a finished video — script, storyboard, voice and render — in one place.</p>
              <p>We are glad to have you.</p>
              <hr style="border: 0; border-top: 1px solid #eaeaea; margin: 20px 0;" />
              <p style="font-size: 10px; color: #888; text-align: center;">
                Zreela — a Brandavox Ltd product, Aba, Abia State, Nigeria.
              </p>
            </div>
          </div>
        `;
    const text = `Hello ${firstName}, welcome to Zreela — the studio where stories become films. Your workspace is ready. We are glad to have you.`;
    const response = strasendKey
      ? await fetch(
          `${(process.env.STRASEND_API_URL || 'https://strasend.onrender.com').replace(/\/+$/, '')}/send`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Api-Key': strasendKey,
            },
            body: JSON.stringify({
              from: `Zreela <${process.env.STRASEND_FROM_EMAIL || 'zreela@strasend.brandavox.com'}>`,
              to: email,
              subject,
              html,
              text,
            }),
          },
        )
      : await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: process.env.EMAIL_FROM || 'Zreela <brandavoxltd@gmail.com>',
            to: [email],
            subject,
            html,
          }),
        });

    if (!response.ok) {
      console.error('Welcome email could not be sent (provider error).');
    }
  } catch (err) {
    console.error('Welcome email could not be sent.');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = registerSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: result.error.issues[0].message,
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

    // Spam-signup brake (audit M2): a handful of new workspaces per
    // IP per hour is plenty for real users.
    const signupRate = ipRateLimit(`register-ip:${clientIp(request)}`, 5, 60 * 60_000);
    if (!signupRate.allowed) {
      return NextResponse.json(
        { success: false, data: null, error: 'Too many sign-ups from this connection. Wait a while and try again.' },
        { status: 429, headers: { 'Retry-After': String(signupRate.retryAfterSeconds) } }
      );
    }
    const { email, password, fullName, orgName } = result.data;
    // Server-decided starting plan — never client-supplied (see schema).
    const plan = 'free';

    // Burner email blocker check
    const emailParts = email.split('@');
    const domain = emailParts[emailParts.length - 1].toLowerCase();
    if (DISPOSABLE_DOMAINS.includes(domain)) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'Registration rejected: Disposable/burner email domains are blocked for security.',
        },
        { status: 400 }
      );
    }

    // Create organization slug (clean string for URLs)
    const orgSlug = orgName
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const supabase = await createClient();
    const serviceSupabase = createServiceClient();

    // 1. Sign up the user in Supabase Auth (password hashed by the backend)
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    });

    if (authError) {
      console.error('Sign-up refused by auth backend:', authError.message);
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'Could not create your account with those details. Check them and try again.',
        },
        { status: 400 }
      );
    }

    // Duplicate sign-up: when the email already belongs to an account,
    // the auth backend returns an obfuscated user with no identities
    // rather than an error. Answer neutrally — exactly like a fresh
    // sign-up that still needs email confirmation — and write nothing,
    // so this route cannot be used to enumerate registered emails and
    // never leaves orphan organisations behind.
    if (authData.user && (authData.user.identities?.length ?? 0) === 0) {
      return NextResponse.json({
        success: true,
        data: { emailConfirmationRequired: true },
        error: null,
      });
    }

    const userId = authData.user?.id;

    // Belt-and-braces duplicate check: whatever shape the auth backend
    // returns for an already-registered email, an existing account
    // profile for this user id means this is a duplicate sign-up —
    // answer with the same neutral response and write nothing.
    if (userId) {
      const { data: existingProfile } = await serviceSupabase
        .from('users')
        .select('id')
        .eq('id', userId)
        .maybeSingle();
      if (existingProfile) {
        return NextResponse.json({
          success: true,
          data: { emailConfirmationRequired: true },
          error: null,
        });
      }
    }

    if (!userId) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'User account creation failed',
        },
        { status: 400 }
      );
    }

    // 2. Create Organization (via service role to bypass RLS initially)
    const { data: org, error: orgError } = await serviceSupabase
      .from('organizations')
      .insert({
        name: orgName,
        slug: `${orgSlug}-${Math.random().toString(36).substring(2, 6)}`, // suffix to ensure uniqueness
        plan,
      })
      .select('id')
      .single();

    if (orgError) {
      // Server-side only: keep the real database error (code + message)
      // in the logs — the neutral user-facing message below must never
      // be the only trace of why setup failed.
      console.error('Organization creation failed during registration.', {
        code: orgError.code ?? null,
        message: orgError.message ?? null,
        details: orgError.details ?? null,
      });
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'Account setup failed — please try again.',
        },
        { status: 500 }
      );
    }

    // 3. Create Public User Profile linked to the Organization
    const { error: userError } = await serviceSupabase
      .from('users')
      .insert({
        id: userId,
        email,
        full_name: fullName,
        role: 'owner',
        organization_id: org.id,
      });

    if (userError) {
      console.error('User profile creation failed during registration.', {
        code: userError.code ?? null,
        message: userError.message ?? null,
        details: userError.details ?? null,
      });
      // Do not leave the just-created organisation behind as an orphan.
      await serviceSupabase.from('organizations').delete().eq('id', org.id);
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'Account setup failed — please try again.',
        },
        { status: 500 }
      );
    }

    // 4. Update Organization Owner
    await serviceSupabase
      .from('organizations')
      .update({ owner_id: userId })
      .eq('id', org.id);

    // 5. Initialize Feature Flags for Organization — the Free starting
    // matrix, mirrored by src/lib/account-setup.ts (the self-heal
    // path). Paid-tier flags unlock only on confirmed-payment
    // activation, never at sign-up.
    await serviceSupabase
      .from('feature_flags')
      .insert({
        organization_id: org.id,
        flags: {
          AI_STUDIO: true,
          CRM_INTELLIGENCE: true,
          CAMPAIGN_PLANNER: true,
          CONTENT_CALENDAR: true,
          COLLABORATION_HUB: false,
          DEVELOPER_PORTAL: false,
          MEMORY_ENGINE: true,
          RECOVERY_AGENT: false,
          ADVANCED_ANALYTICS: false,
          WHITE_LABEL: false,
        },
      });

    // 6. Welcome email (best-effort; never blocks registration)
    await sendWelcomeEmail(email, fullName);

    return NextResponse.json({
      success: true,
      data: {
        userId,
        organizationId: org.id,
        // When email confirmation is enabled on the backend there is
        // no session yet — the client shows a "check your email" state
        // instead of entering the studio.
        emailConfirmationRequired: !authData.session,
      },
      error: null,
    });
  } catch (err: unknown) {
    console.error('Registration error:', err);
    return NextResponse.json(
      {
        success: false,
        data: null,
        error: 'An internal server error occurred during registration',
      },
      { status: 500 }
    );
  }
}
