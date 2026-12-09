// Zreela API — Super Admin: AI provider API key (Integrations).
// Location: src/app/api/admin/ai-provider-key/route.ts
//
// Same pattern as the Scrinus/Strasend admin Integrations: the owner pastes
// the provider key here; it is stored encrypted in Zreela's platform secrets
// store and is NEVER returned — GET reports only whether one is configured.
// Access is limited to Super Admin accounts (PLATFORM_ADMIN_EMAILS).

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  isPlatformAdmin,
  providerKeyStatus,
  setStoredProviderKey,
  clearStoredProviderKey,
} from '@/lib/platform/secrets';

export const runtime = 'nodejs';

const PROVIDER = 'groq';

async function requirePlatformAdmin(): Promise<NextResponse | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ success: false, data: null, error: 'Sign in required' }, { status: 401 });
  }
  if (!isPlatformAdmin(user.email)) {
    return NextResponse.json(
      { success: false, data: null, error: 'Super Admin access only' },
      { status: 403 }
    );
  }
  return null;
}

export async function GET() {
  const denied = await requirePlatformAdmin();
  if (denied) return denied;
  const status = await providerKeyStatus(PROVIDER);
  return NextResponse.json({
    success: true,
    data: { provider: PROVIDER, configured: status.configured, updatedAt: status.updatedAt },
    error: null,
  });
}

export async function POST(request: NextRequest) {
  const denied = await requirePlatformAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => ({}))) as { apiKey?: string };
  const apiKey = String(body.apiKey || '').trim();
  if (apiKey.length < 10) {
    return NextResponse.json(
      { success: false, data: null, error: 'That key looks too short — paste the full API key.' },
      { status: 400 }
    );
  }
  await setStoredProviderKey(PROVIDER, apiKey);
  const status = await providerKeyStatus(PROVIDER);
  return NextResponse.json({
    success: true,
    data: { provider: PROVIDER, configured: status.configured, updatedAt: status.updatedAt },
    error: null,
  });
}

export async function DELETE() {
  const denied = await requirePlatformAdmin();
  if (denied) return denied;
  await clearStoredProviderKey(PROVIDER);
  return NextResponse.json({
    success: true,
    data: { provider: PROVIDER, configured: false, updatedAt: null },
    error: null,
  });
}
