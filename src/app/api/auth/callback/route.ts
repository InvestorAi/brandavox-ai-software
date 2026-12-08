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
    return NextResponse.redirect(`${origin}/login?error=Sign-in is not available yet`);
  }

  try {
    if (code) {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${next}`);
      }
      console.error('Supabase OAuth exchange error:', error);
    }

    return NextResponse.redirect(`${origin}/login?error=Google authentication failed`);
  } catch (err) {
    console.error('OAuth Callback route error:', err);
    return NextResponse.redirect(new URL('/login?error=Google callback routing error', request.url));
  }
}
