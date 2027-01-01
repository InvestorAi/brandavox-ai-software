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
import { CREDIT_COSTS } from '@/config/pricing';
import { checkRateLimit, getOrgPlan, refundCredits, reserveCredits } from '@/lib/credits/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_CHARS = 1200;

export async function POST(request: NextRequest) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;
  // Shared database-backed limiter (the old in-memory map reset per
  // serverless instance) + plan gate + credit metering (audit M3).
  const rate = await checkRateLimit(access.organizationId, 'voice');
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, data: null, error: 'Too many voice generations in a short time. Wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }
  const plan = await getOrgPlan(access.organizationId);
  if (!plan.features.voiceStudio) {
    return NextResponse.json(
      { success: false, data: null, error: 'Voiceover generation is not included in your plan. Upgrade your plan to use it — see /pricing.' },
      { status: 403 }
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

  const reservation = await reserveCredits(access.organizationId, { text: CREDIT_COSTS.voice });
  if (reservation && !reservation.sufficient) {
    return NextResponse.json(
      { success: false, data: null, error: "Your plan's text credits for this period are used up." },
      { status: 402 }
    );
  }

  try {
    if (voice.provider === 'mms' && voice.model) {
      const token = process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY;
      const res = await fetch(`https://router.huggingface.co/hf-inference/models/${voice.model}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ inputs: text.slice(0, 500) }),
      });
      if (!res.ok) throw new Error(`mms ${res.status}`);
      const audio = Buffer.from(await res.arrayBuffer());
      if (audio.length < 1000) throw new Error('empty audio');
      return new NextResponse(new Uint8Array(audio), { status: 200, headers: { 'Content-Type': res.headers.get('content-type') || 'audio/wav', 'Content-Disposition': `attachment; filename="zreela-voice-${voice.language.toLowerCase()}.wav"`, 'Cache-Control': 'private, no-store' } });
    }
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
      },
    });
  } catch (err) {
    await refundCredits(access.organizationId, { text: CREDIT_COSTS.voice });
    console.error('Voice synthesis failed:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'The voice service could not generate that just now. Try again in a moment.' },
      { status: 502 }
    );
  }
}
