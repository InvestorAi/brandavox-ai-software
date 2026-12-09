// Zreela — bearer-token guard for the internal render-worker API.
// Location: src/lib/story/worker-auth.ts

import crypto from 'crypto';
import type { NextRequest } from 'next/server';

export function workerAuthorized(request: NextRequest): boolean {
  const expected = process.env.RENDER_WORKER_TOKEN || '';
  if (!expected) return false;
  const header = request.headers.get('authorization') || '';
  const provided = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!provided || provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}
