import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export async function POST() {
  try {
    if (!isSupabaseConfigured()) {
      // No backend, no session — signing out is trivially complete.
      return NextResponse.json({
        success: true,
        data: null,
        error: null,
      });
    }

    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      return NextResponse.json(
        { success: false, data: null, error: 'Sign out failed' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: null,
      error: null,
    });
  } catch (err) {
    console.error('Sign-out error:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
