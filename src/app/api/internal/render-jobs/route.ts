// Zreela internal API — render worker job feed.
// Location: src/app/api/internal/render-jobs/route.ts
//
// Trusted-process endpoint for the VM render worker. Guarded by a bearer
// token (RENDER_WORKER_TOKEN) compared in constant time; there is no user
// session on these routes. Returns stories whose render job is queued.

import { NextRequest, NextResponse } from 'next/server';
import { listQueuedStories } from '@/lib/story/service-store';
import { workerAuthorized } from '@/lib/story/worker-auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  if (!workerAuthorized(request)) {
    return NextResponse.json({ success: false, data: null, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const stories = await listQueuedStories(5);
    return NextResponse.json({ success: true, data: stories, error: null });
  } catch (err) {
    console.error('internal render-jobs list failed:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Could not list render jobs' },
      { status: 500 }
    );
  }
}
