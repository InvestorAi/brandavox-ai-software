// Zreela public API v1 — index (no key required; discovery only).
import { NextResponse } from 'next/server';
import { corsPreflight } from '@/lib/api/public';
import { API_SCOPES } from '@/lib/api/public-core';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return corsPreflight();
}

export async function GET() {
  return NextResponse.json(
    {
      success: true,
      data: {
        name: 'Zreela API',
        version: 'v1',
        docs: '/developers',
        authentication: 'Authorization: Bearer <api key> (create keys in your dashboard under Developer)',
        scopes: API_SCOPES,
        endpoints: [
          'GET /api/v1/credits',
          'GET /api/v1/usage',
          'GET /api/v1/stories',
          'POST /api/v1/stories',
          'GET /api/v1/stories/{id}',
          'PATCH /api/v1/stories/{id}',
          'POST /api/v1/stories/{id}/storyboard',
          'POST /api/v1/stories/{id}/renders',
          'GET /api/v1/stories/{id}/renders',
          'GET /api/v1/stories/{id}/export?kind=video|srt|package',
          'POST /api/v1/images',
          'GET /api/v1/voices',
          'POST /api/v1/voice',
          'POST /api/v1/translations',
        ],
      },
      error: null,
    },
    { headers: { 'Access-Control-Allow-Origin': '*' } }
  );
}
