// Zreela public API v1 — voice catalog.
import { NextRequest } from 'next/server';
import { apiOk, corsPreflight, withPublicApi } from '@/lib/api/public';
import { NATIVE_VOICES } from '@/lib/voice/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function OPTIONS() { return corsPreflight(); }

export async function GET(request: NextRequest) {
  return withPublicApi(request, { scope: 'voice:generate', route: 'GET /v1/voices' }, async () =>
    apiOk(
      NATIVE_VOICES.map((v) => ({
        id: v.id,
        name: v.name,
        gender: v.gender,
        country: v.country,
        language: v.language,
        note: v.note,
      }))
    )
  );
}
