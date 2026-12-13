// Zreela public API v1 — script translation.
// Paid-plan feature (see pricing): Free workspaces get an honest
// upgrade error. 500 text credits on success, nothing on failure.
import { NextRequest } from 'next/server';
import { apiError, apiOk, corsPreflight, creditsError, planGateError, withPublicApi } from '@/lib/api/public';
import { resolveAIProvider, MockAIProvider } from '@/lib/ai/provider';
import { CREDIT_COSTS } from '@/config/pricing';
import { checkRateLimit, refundCredits, reserveCredits } from '@/lib/credits/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;
export async function OPTIONS() { return corsPreflight(); }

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
  return withPublicApi(request, { scope: 'translations:write', route: 'POST /v1/translations' }, async (ctx) => {
    if (!ctx.plan.features.translation) return planGateError(ctx, 'Script translation');

    const rate = await checkRateLimit(ctx.organizationId, 'translation');
    if (!rate.allowed) {
      return apiError(429, 'rate_limited', 'Too many translation requests in a short time. Wait a moment and try again.', {
        'Retry-After': String(rate.retryAfterSeconds),
      });
    }

    const body = await request.json().catch(() => ({}));
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const languageKey = typeof body?.language === 'string' ? body.language : '';
    const language = LANGUAGES[languageKey];
    const slang = body?.slang === true;
    if (!text) return apiError(400, 'validation_error', 'Send the script to translate: {"text": "...", "language": "yoruba"}.');
    if (text.length > 4000) return apiError(400, 'validation_error', 'That script is too long — keep it under 4,000 characters per translation.');
    if (!language) {
      return apiError(400, 'validation_error', `language must be one of: ${Object.keys(LANGUAGES).join(', ')}.`);
    }

    const provider = await resolveAIProvider();
    if (provider instanceof MockAIProvider) {
      return apiError(503, 'generation_unavailable', 'Translation is not available right now. Nothing was charged.');
    }
    const reservation = await reserveCredits(ctx.organizationId, { text: CREDIT_COSTS.translation });
    if (reservation && !reservation.sufficient) return creditsError('text');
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
    for (let attempt = 0; attempt < 2 && !translation; attempt++) {
      try {
        const result = await provider.generate(systemPrompt, userPrompt);
        const parsed = JSON.parse(result.content);
        if (typeof parsed?.translation === 'string' && parsed.translation.trim()) {
          translation = parsed.translation.trim();
        }
      } catch {
        // one retry, then an honest failure below
      }
    }
    if (!translation) {
      await refundCredits(ctx.organizationId, { text: CREDIT_COSTS.translation });
      return apiError(502, 'generation_failed', 'Translation could not be completed just now. Nothing was charged — please try again.');
    }

    return apiOk({ translation, language: languageKey, slang }, 200, balance ? { credits: balance } : undefined);
  });
}
