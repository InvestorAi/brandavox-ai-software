import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';

// Only same-site paths may be used as the post-sign-in destination:
// a single leading slash, never protocol-relative or absolute URLs.
function safeNext(raw: string | null): string {
  if (!raw) return '/overview';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) {
    return '/overview';
  }
  return raw;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeNext(searchParams.get('next'));

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login?error=Sign-in is temporarily unavailable. Please try again shortly.`);
  }

  try {
    if (code) {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${next}`);
      }
      console.error('Supabase auth code exchange error:', error);
    }

    // A failed recovery exchange lands on the reset page itself, which
    // detects the missing session and explains the link is invalid or
    // expired. Other flows land back on sign-in with a neutral message.
    if (next === '/reset-password') {
      return NextResponse.redirect(`${origin}/reset-password`);
    }
    return NextResponse.redirect(
      `${origin}/login?error=That sign-in link is invalid or has expired`
    );
  } catch (err) {
    console.error('Auth callback route error:', err);
    if (next === '/reset-password') {
      return NextResponse.redirect(`${origin}/reset-password`);
    }
    return NextResponse.redirect(
      new URL('/login?error=That sign-in link is invalid or has expired', request.url)
    );
  }
}
