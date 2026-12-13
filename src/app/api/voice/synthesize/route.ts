// Zreela API — Native voiceover synthesis
// Location: src/app/api/voice/synthesize/route.ts
//
// Real server-side neural TTS for the African voice catalog
// (src/lib/voice/catalog.ts). Returns MP3 audio the studio can play
// and download. Sign-in required; text capped; per-organisation
// rate limit so one account cannot drain the provider. Honest
// failure: if the provider refuses, the user gets a plain error —
// never a silent device-voice substitution.

import { NextRequest, NextResponse } from 'next/server';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { requireStoryAccess } from '@/lib/story/access';
import { findVoice, VOICE_AGE_STYLES, type VoiceAgeStyle } from '@/lib/voice/catalog';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_CHARS = 1200;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 20;
const hits = new Map<string, number[]>();

function rateLimited(orgId: string): boolean {
  const now = Date.now();
  const list = (hits.get(orgId) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(orgId, list);
  return list.length > RATE_MAX;
}

export async function POST(request: NextRequest) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;
  if (rateLimited(access.organizationId)) {
    return NextResponse.json(
      { success: false, data: null, error: 'Too many voice generations in a short time. Wait a minute and try again.' },
      { status: 429 }
    );
  }

  let body: { text?: unknown; voiceId?: unknown; age?: unknown; rate?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, data: null, error: 'Invalid request.' }, { status: 400 });
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) {
    return NextResponse.json({ success: false, data: null, error: 'Type a script first.' }, { status: 400 });
  }
  if (text.length > MAX_CHARS) {
    return NextResponse.json(
      { success: false, data: null, error: `Keep one generation under ${MAX_CHARS} characters. Split longer scripts into parts.` },
      { status: 400 }
    );
  }
  const voice = findVoice(typeof body.voiceId === 'string' ? body.voiceId : '');
  if (!voice) {
    return NextResponse.json({ success: false, data: null, error: 'Choose a voice from the catalog.' }, { status: 400 });
  }
  const age: VoiceAgeStyle =
    body.age === 'child' || body.age === 'young' || body.age === 'elder' ? body.age : 'adult';
  const style = VOICE_AGE_STYLES[age];
  const userRate = typeof body.rate === 'number' && body.rate >= 0.5 && body.rate <= 1.75 ? body.rate : 1;

  try {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice.id, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, {
      pitch: style.pitch,
      rate: Math.round(style.rate * userRate * 100) / 100,
    });
    const chunks: Buffer[] = [];
    const timeout = setTimeout(() => audioStream.destroy(new Error('timeout')), 45_000);
    try {
      for await (const chunk of audioStream) chunks.push(chunk as Buffer);
    } finally {
      clearTimeout(timeout);
    }
    const audio = Buffer.concat(chunks);
    if (audio.length < 1000) throw new Error('empty audio');
    return new NextResponse(new Uint8Array(audio), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Disposition': `attachment; filename="zreela-voice-${voice.name.toLowerCase()}.mp3"`,
        'Cache-Control': 'private, no-store',
        'X-Zreela-Voice': voice.id,
      },
    });
  } catch (err) {
    console.error('Voice synthesis failed:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'The voice service could not generate that just now. Try again in a moment.' },
      { status: 502 }
    );
  }
}
