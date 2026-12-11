// Retired 2026-12-11 (owner-authorised orphaned-API gating).
// This endpoint belonged to a studio page deleted in the theatre
// sweep (commits a850de4/a52da8e). It stayed reachable by any
// signed-in user, with a mock-DB fallback when Supabase was
// unconfigured. No live UI depends on it (verified by grep; the
// design studio no longer fetches /api/brands). It now answers an
// honest 410 Gone for every method instead of serving data.

import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function gone() {
  return NextResponse.json(
    { success: false, data: null, error: 'This feature has been retired.' },
    { status: 410 }
  );
}

export const GET = gone;
export const POST = gone;
export const PUT = gone;
export const PATCH = gone;
export const DELETE = gone;
