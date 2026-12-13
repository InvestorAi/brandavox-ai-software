// Zreela public API v1 — voiceover synthesis (MP3).
// Same voices and limits as the dashboard Voice studio, metered
// against text credits and rate limited per workspace.
import { NextRequest, NextResponse } from 'next/server';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { apiError, corsPreflight, planGateError, withPublicApi } from '@/lib/api/public';
import { findVoice, VOICE_AGE_STYLES, type VoiceAgeStyle } from '@/lib/voice/catalog';
import { CREDIT_COSTS } from '@/config/pricing';
import { checkRateLimit, refundCredits, reserveCredits } from '@/lib/credits/server';
import { creditsError } from '@/lib/api/public';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function OPTIONS() { return corsPreflight(); }

const MAX_CHARS = 1200;

export async function POST(request: NextRequest) {
  return withPublicApi(request, { scope: 'voice:generate', route: 'POST /v1/voice' }, async (ctx) => {
    if (!ctx.plan.features.voiceStudio) return planGateError(ctx, 'Voiceover generation');
    const rate = await checkRateLimit(ctx.organizationId, 'voice');
    if (!rate.allowed) {
      return apiError(429, 'rate_limited', 'Too many voice generations in a short time. Wait a minute and try again.', {
        'Retry-After': String(rate.retryAfterSeconds),
      });
    }
    const body = await request.json().catch(() => null);
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!text) return apiError(400, 'validation_error', 'Send the script to speak: {"text": "...", "voiceId": "..."}.');
    if (text.length > MAX_CHARS) {
      return apiError(400, 'validation_error', `Keep one generation under ${MAX_CHARS} characters. Split longer scripts into parts.`);
    }
    const voice = findVoice(typeof body?.voiceId === 'string' ? body.voiceId : '');
    if (!voice) return apiError(400, 'validation_error', 'Choose a voiceId from GET /api/v1/voices.');
    const age: VoiceAgeStyle =
      body?.age === 'child' || body?.age === 'young' || body?.age === 'elder' ? body.age : 'adult';
    const style = VOICE_AGE_STYLES[age];
    const userRate = typeof body?.rate === 'number' && body.rate >= 0.5 && body.rate <= 1.75 ? body.rate : 1;

    const reservation = await reserveCredits(ctx.organizationId, { text: CREDIT_COSTS.voice });
    if (reservation && !reservation.sufficient) return creditsError('text');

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
        },
      });
    } catch (err) {
      await refundCredits(ctx.organizationId, { text: CREDIT_COSTS.voice });
      console.error('Public API voice synthesis failed:', err);
      return apiError(502, 'generation_failed', 'The voice service could not generate that just now. Nothing was charged — try again in a moment.');
    }
  });
}
