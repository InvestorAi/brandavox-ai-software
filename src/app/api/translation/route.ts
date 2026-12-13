// Zreela API — Script translation
// Location: src/app/api/translation/route.ts
//
// Real translation only (studio sweep 2026-12-11): the old page returned
// hardcoded canned text whatever the user typed. This route translates
// the actual input with the platform AI provider (owner's Groq key via
// the Super-Admin secrets store, same resolution as story generation).
// If no real provider is configured it answers honestly and charges
// nothing — never a canned substitute.

import { NextRequest, NextResponse } from 'next/server';
import { requireStoryAccess } from '@/lib/story/access';
import { resolveAIProvider, MockAIProvider } from '@/lib/ai/provider';
import { CREDIT_COSTS } from '@/config/pricing';
import { checkRateLimit, getOrgPlan, refundCredits, reserveCredits } from '@/lib/credits/server';

export const runtime = 'nodejs';
export const maxDuration = 120;

const LANGUAGES: Record<string, string> = {
  swahili: 'Swahili (Kiswahili)',
  yoruba: 'Yoruba (Yorùbá)',
  pidgin: 'Nigerian Pidgin',
  igbo: 'Igbo',
  hausa: 'Hausa',
  french: 'French',
  spanish: 'Spanish',
  japanese: 'Japanese',
  swedish: 'Swedish',
};

export async function POST(request: NextRequest) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;

  try {
    const rate = await checkRateLimit(access.organizationId, 'translation');
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, data: null, error: 'Too many requests — please wait a moment and try again' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const languageKey = typeof body?.language === 'string' ? body.language : '';
    const language = LANGUAGES[languageKey];
    const slang = body?.slang === true;

    if (!text) {
      return NextResponse.json(
        { success: false, data: null, error: 'Enter the script you want translated first.' },
        { status: 400 }
      );
    }
    if (text.length > 4000) {
      return NextResponse.json(
        { success: false, data: null, error: 'That script is too long — keep it under 4,000 characters per translation.' },
        { status: 400 }
      );
    }
    if (!language) {
      return NextResponse.json(
        { success: false, data: null, error: 'Choose a target language.' },
        { status: 400 }
      );
    }

    // Plan gate (audit M3): translation is a paid-plan feature.
    const plan = await getOrgPlan(access.organizationId);
    if (!plan.features.translation) {
      return NextResponse.json(
        { success: false, data: null, error: 'Script translation is not included in your plan. Upgrade your plan to use it — see /pricing.' },
        { status: 403 }
      );
    }

    const provider = await resolveAIProvider();
    if (provider instanceof MockAIProvider) {
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'Translation is not available right now. Nothing was charged.',
        },
        { status: 503 }
      );
    }

    const reservation = await reserveCredits(access.organizationId, {
      text: CREDIT_COSTS.translation,
    });
    if (reservation && !reservation.sufficient) {
      return NextResponse.json(
        { success: false, data: null, error: "Your plan's text credits for this period are used up." },
        { status: 402 }
      );
    }
    const balance = reservation?.balance ?? null;

    const systemPrompt =
      'You are a professional translator for video scripts and marketing copy. ' +
      'Translate the user text faithfully, preserving meaning, numbers, names and line breaks. ' +
      (slang
        ? 'Adapt it into natural everyday spoken language with local idiom where it fits, the way a native speaker would actually say it — not stiff dictionary phrasing. '
        : 'Use clear, standard written language. ') +
      'Respond with JSON only: {"translation": "<the translated text>"}';
    const userPrompt = `Target language: ${language}\n\nText to translate:\n${text}`;

    let translation = '';
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2 && !translation; attempt++) {
      try {
        const result = await provider.generate(systemPrompt, userPrompt);
        const parsed = JSON.parse(result.content);
        if (typeof parsed?.translation === 'string' && parsed.translation.trim()) {
          translation = parsed.translation.trim();
        } else {
          lastError = new Error('provider returned no translation');
        }
      } catch (err) {
        lastError = err;
      }
    }

    if (!translation) {
      await refundCredits(access.organizationId, { text: CREDIT_COSTS.translation });
      console.error('Translation failed:', lastError);
      return NextResponse.json(
        {
          success: false,
          data: null,
          error: 'Translation could not be completed just now. Nothing was charged — please try again.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      data: { translation, language: languageKey, slang },
      meta: balance ? { credits: balance } : {},
      error: null,
    });
  } catch (err) {
    console.error('Error translating script:', err);
    return NextResponse.json(
      { success: false, data: null, error: 'Server error' },
      { status: 500 }
    );
  }
}
