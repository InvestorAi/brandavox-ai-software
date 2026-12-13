// Zreela API — Image studio: download an image as a file
// Location: src/app/api/image/download/route.ts
//
// Same-origin download proxy: the studio's Download button must save
// the file, not navigate the user away to the image's host. Only
// hosts Zreela itself serves results from are allowed (our Supabase
// Storage, plus the legacy Unsplash library host) — this is not an
// open proxy. Sign-in required, like every studio route.

import { NextRequest, NextResponse } from 'next/server';
import { requireStoryAccess } from '@/lib/story/access';
import { fetchBytesBounded } from '@/lib/security/fetch-guard';

export const runtime = 'nodejs';
export const maxDuration = 60;

function isAllowedImageUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (host === 'images.unsplash.com') return url;
  // Only this project's own storage, story-images bucket — not any
  // *.supabase.co tenant (audit M4).
  try {
    const own = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '');
    if (
      host === own.hostname &&
      url.pathname.startsWith('/storage/v1/object/public/story-images/')
    ) {
      return url;
    }
  } catch {
    return null;
  }
  return null;
}

export async function GET(request: NextRequest) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  const target = isAllowedImageUrl(request.nextUrl.searchParams.get('url') ?? '');
  if (!target) {
    return NextResponse.json(
      { success: false, data: null, error: 'That image cannot be downloaded from here.' },
      { status: 400 }
    );
  }

  try {
    const result = await fetchBytesBounded(target.toString(), {
      timeoutMs: 30_000,
      maxBytes: 15 * 1024 * 1024,
      headers: { 'User-Agent': 'Zreela-ImageStudio/1.0 (download)' },
      requireImageContentType: true,
    });
    if (!result || result.status < 200 || result.status >= 300) {
      return NextResponse.json(
        { success: false, data: null, error: 'That image is no longer available. Generate it again to get a fresh copy.' },
        { status: 502 }
      );
    }
    const contentType = result.contentType;
    const bytes = new Uint8Array(result.bytes);
    const ext = contentType.includes('png') ? 'png' : contentType.includes('webp') ? 'webp' : 'jpg';
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="zreela-image.${ext}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    console.error('Error downloading studio image:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Download failed — please try again.' },
      { status: 502 }
    );
  }
}
