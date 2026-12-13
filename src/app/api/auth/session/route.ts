// Zreela API — Is there a live session? (boolean only)
// Location: src/app/api/auth/session/route.ts
//
// Auth cookies are HttpOnly, so browser JS cannot (and must not)
// read the session itself. Pages that only need to know whether a
// recovery/sign-in session exists ask here instead. No user detail
// is returned.

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ success: true, data: { authenticated: false }, error: null });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return NextResponse.json({
    success: true,
    data: { authenticated: Boolean(user) },
    error: null,
  });
}
