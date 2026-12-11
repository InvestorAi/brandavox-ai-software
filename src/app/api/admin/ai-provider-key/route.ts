// Zreela API — Super Admin: AI provider API keys (Integrations).
// Location: src/app/api/admin/ai-provider-key/route.ts
//
// Same pattern as the Scrinus/Strasend admin Integrations: the owner pastes
// a provider key here; it is stored encrypted in Zreela's platform secrets
// store and is NEVER returned — GET reports only whether one is configured.
// Access is limited to Super Admin accounts (PLATFORM_ADMIN_EMAILS).
//
// Providers: "groq" (story generation) and "pollinations" (image
// generation — a registered token removes the free-tier watermark and
// raises rate limits). Requests without a provider default to "groq" for
// backward compatibility.

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  isPlatformAdmin,
  providerKeyStatus,
  setStoredProviderKey,
  clearStoredProviderKey,
} from '@/lib/platform/secrets';

export const runtime = 'nodejs';

const PROVIDERS = ['groq', 'pollinations'] as const;
type Provider = (typeof PROVIDERS)[number];

function parseProvider(value: unknown): Provider | null {
  if (value === undefined || value === null || value === '') return 'groq';
  return (PROVIDERS as readonly string[]).includes(String(value))
    ? (String(value) as Provider)
    : null;
}

function unknownProvider() {
  return NextResponse.json(
    { success: false, data: null, error: 'Unknown provider.' },
    { status: 400 }
  );
}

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

export async function GET(request: NextRequest) {
  const denied = await requirePlatformAdmin();
  if (denied) return denied;
  const provider = parseProvider(request.nextUrl.searchParams.get('provider'));
  if (!provider) return unknownProvider();
  const status = await providerKeyStatus(provider);
  return NextResponse.json({
    success: true,
    data: { provider, configured: status.configured, updatedAt: status.updatedAt },
    error: null,
  });
}

export async function POST(request: NextRequest) {
  const denied = await requirePlatformAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => ({}))) as { apiKey?: string; provider?: string };
  const provider = parseProvider(body.provider);
  if (!provider) return unknownProvider();
  const apiKey = String(body.apiKey || '').trim();
  if (apiKey.length < 10) {
    return NextResponse.json(
      { success: false, data: null, error: 'That key looks too short — paste the full API key.' },
      { status: 400 }
    );
  }
  await setStoredProviderKey(provider, apiKey);
  const status = await providerKeyStatus(provider);
  return NextResponse.json({
    success: true,
    data: { provider, configured: status.configured, updatedAt: status.updatedAt },
    error: null,
  });
}

export async function DELETE(request: NextRequest) {
  const denied = await requirePlatformAdmin();
  if (denied) return denied;
  const provider = parseProvider(request.nextUrl.searchParams.get('provider'));
  if (!provider) return unknownProvider();
  await clearStoredProviderKey(provider);
  return NextResponse.json({
    success: true,
    data: { provider, configured: false, updatedAt: null },
    error: null,
  });
}
