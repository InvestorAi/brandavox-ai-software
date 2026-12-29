import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Only in-app destinations may follow an auth callback. A caller
// supplied `next` must never become an open redirect.
const ALLOWED_NEXT = new Set(['/overview', '/reset-password', '/login']);

export async function GET(request: Request) {
  try {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get('code');
    const requestedNext = searchParams.get('next') ?? '/overview';
    const next = ALLOWED_NEXT.has(requestedNext) ? requestedNext : '/overview';

    if (code) {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${next}`);
      }
      console.error('[Auth] Callback exchange failed:', error.message);
    }

    return NextResponse.redirect(`${origin}/login?error=sign-in-failed`);
  } catch (err) {
    console.error('[Auth] Callback failed:', err);
    return NextResponse.redirect(new URL('/login?error=sign-in-failed', request.url));
  }
}
