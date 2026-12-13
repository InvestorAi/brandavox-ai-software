// Zreela — public developer API documentation.
// Location: src/app/developers/page.tsx
//
// Every number on this page comes from the same config the server
// enforces (src/config/pricing.ts + src/lib/api/public-core.ts), so
// the docs cannot drift from the API. No provider names or internal
// details appear here — plain words only.

import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CREDIT_COSTS, PLANS, formatNgn } from '@/config/pricing';
import { API_PLAN_LIMITS, API_SCOPES, SCOPE_DESCRIPTIONS } from '@/lib/api/public-core';
import ScrollReveal from '@/components/ScrollReveal';
import ThemeToggle from '@/components/ThemeToggle';

export const metadata: Metadata = {
  title: 'Developer API — Build with Zreela',
  description:
    'Create stories, storyboard images, voiceovers and finished videos from your own app with the Zreela API. API keys, clear credit costs, honest limits.',
  alternates: { canonical: '/developers' },
  openGraph: {
    title: 'Zreela Developer API',
    description:
      'Stories, images, voice and renders over a simple API, metered by the same credits as the studio.',
    url: '/developers',
  },
};

const ENDPOINTS: Array<{ method: string; path: string; scope: string; what: string; cost: string }> = [
  { method: 'GET', path: '/api/v1/credits', scope: 'credits:read', what: 'Your credit balance for this period', cost: 'No credits' },
  { method: 'GET', path: '/api/v1/usage', scope: 'credits:read', what: 'API requests used this month, your plan limits and balance', cost: 'No credits' },
  { method: 'GET', path: '/api/v1/stories', scope: 'stories:read', what: 'List your stories (newest first, ?limit= up to 100)', cost: 'No credits' },
  { method: 'POST', path: '/api/v1/stories', scope: 'stories:write', what: 'Write a full story script with scenes from one idea', cost: `${CREDIT_COSTS.storyScript.toLocaleString('en-NG')} text credits` },
  { method: 'GET', path: '/api/v1/stories/{id}', scope: 'stories:read', what: 'Read one story with its scenes', cost: 'No credits' },
  { method: 'PATCH', path: '/api/v1/stories/{id}', scope: 'stories:write', what: 'Edit title, hook, scenes, voice and more', cost: 'No credits' },
  { method: 'POST', path: '/api/v1/stories/{id}/storyboard', scope: 'stories:write', what: 'Generate storyboard images for scenes (all, missing, or one sceneNumber)', cost: `${CREDIT_COSTS.image} image credit per scene` },
  { method: 'POST', path: '/api/v1/stories/{id}/renders', scope: 'renders:write', what: 'Queue a finished-video render (returns 202, then poll)', cost: `${CREDIT_COSTS.render} render credit` },
  { method: 'GET', path: '/api/v1/stories/{id}/renders', scope: 'stories:read', what: 'Render status: queued, rendering, done or failed', cost: 'No credits' },
  { method: 'GET', path: '/api/v1/stories/{id}/export?kind=video|srt|package', scope: 'renders:write', what: 'Download the MP4, captions file, or production package', cost: 'No credits' },
  { method: 'POST', path: '/api/v1/images', scope: 'images:generate', what: 'Generate one image from a prompt', cost: `${CREDIT_COSTS.image} image credit` },
  { method: 'GET', path: '/api/v1/voices', scope: 'voice:generate', what: 'The voice catalog: names, countries, languages', cost: 'No credits' },
  { method: 'POST', path: '/api/v1/voice', scope: 'voice:generate', what: 'Generate voiceover audio (MP3, up to 1,200 characters)', cost: 'Included, no credits' },
  { method: 'POST', path: '/api/v1/translations', scope: 'translations:write', what: 'Translate a script (paid plans)', cost: `${CREDIT_COSTS.translation} text credits` },
];

const ERRORS: Array<{ status: string; code: string; meaning: string }> = [
  { status: '400', code: 'validation_error', meaning: 'Something in the request needs fixing. The message says what.' },
  { status: '401', code: 'missing_api_key / invalid_api_key', meaning: 'No key was sent, or the key is not valid. Create keys in your dashboard under Developer.' },
  { status: '402', code: 'insufficient_credits', meaning: 'This period\u2019s credits for that kind of work are used up. Nothing was charged.' },
  { status: '403', code: 'insufficient_scope', meaning: 'The key was not created with the scope this endpoint needs.' },
  { status: '403', code: 'plan_upgrade_required', meaning: 'Your plan does not include that feature. The message names the feature; plans are on the pricing page.' },
  { status: '404', code: 'not_found / not_ready', meaning: 'That story does not exist in your workspace, or the render is not finished yet.' },
  { status: '429', code: 'rate_limited', meaning: 'Too many requests in a short time. Wait for Retry-After seconds and try again.' },
  { status: '429', code: 'monthly_quota_exceeded', meaning: 'This month\u2019s API request allowance is used up. It resets next month.' },
  { status: '429', code: 'free_generation_paused', meaning: 'Free image generation is paused for today — back tomorrow. Paid plans are unaffected. Nothing was charged.' },
  { status: '502', code: 'generation_failed', meaning: 'Generation could not be completed. Nothing was charged — try again.' },
  { status: '503', code: 'generation_unavailable / api_unavailable', meaning: 'That part of the service is unavailable right now. Nothing was charged.' },
];

function Code({ children }: { children: string }) {
  return (
    <pre className="bg-background border border-border-custom rounded-card p-4 text-xs leading-relaxed overflow-x-auto text-text-primary font-mono whitespace-pre">
      {children}
    </pre>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4" data-reveal="up">
      <h2 className="font-display font-bold text-xl text-text-primary">{title}</h2>
      {children}
    </section>
  );
}

export default function DevelopersPage() {
  return (
    <div className="glow-bg min-h-screen bg-background text-text-primary flex flex-col font-sans selection:bg-accent selection:text-white">
      <ScrollReveal />
      <header className="border-b border-border-custom bg-background/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="logo-shine logo-chip flex items-center gap-3">
            <img src="/brand/zreela-lockup-plain.png" alt="Zreela" className="logo-animated h-10 w-auto" />
          </Link>
          <nav className="hidden md:flex items-center gap-8 text-xs font-mono uppercase tracking-wider text-text-muted">
            <Link href="/#studios" className="nav-link">Studios</Link>
            <Link href="/pricing" className="nav-link">Pricing</Link>
            <Link href="/developers" className="nav-link is-active" aria-current="page">Developers</Link>
          </nav>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link href="/login" className="nav-link text-xs font-mono uppercase tracking-wider text-text-primary px-4 py-2">
              Sign in
            </Link>
            <Link
              href="/register"
              className="neon-btn bg-accent hover:bg-accent-hover text-white text-xs font-mono uppercase tracking-wider px-4 py-2.5 rounded-badge transition-colors flex items-center gap-1.5"
            >
              <span>Start creating</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-16 lg:py-20 w-full flex-1 space-y-14">
        <div className="max-w-2xl space-y-4" data-reveal="left">
          <span className="neon-label font-mono text-xs text-accent uppercase tracking-widest font-semibold block">
            Developer API
          </span>
          <h1 className="font-display text-4xl font-bold text-text-primary tracking-tight">
            Build story videos into your own app
          </h1>
          <p className="text-sm md:text-base text-text-muted leading-relaxed">
            Everything the studio does — story scripts, storyboard images, voiceovers and
            finished renders — is available over a simple API. It uses the same credits as
            your plan, charges only when work succeeds, and answers with plain, honest errors.
          </p>
        </div>

        <Section title="Quickstart">
          <p className="text-sm text-text-muted leading-relaxed">
            Create an account, then create an API key in your dashboard under{' '}
            <strong className="text-text-primary">Developer</strong>. The key is shown once —
            copy it somewhere safe. Send it on every request as a bearer token
            (an <code className="font-mono text-text-primary">X-Api-Key</code> header works too).
          </p>
          <Code>{`# 1. Check your balance
curl https://zreela.brandavox.com/api/v1/credits \\
  -H "Authorization: Bearer zr_live_YOUR_KEY"

# 2. Write a story from one idea
curl -X POST https://zreela.brandavox.com/api/v1/stories \\
  -H "Authorization: Bearer zr_live_YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"idea": "A young tailor in Aba who sews for a whole street", "platform": "youtube", "aspectRatio": "16:9"}'

# 3. Generate the storyboard pictures
curl -X POST https://zreela.brandavox.com/api/v1/stories/STORY_ID/storyboard \\
  -H "Authorization: Bearer zr_live_YOUR_KEY" \\
  -H "Content-Type: application/json" -d '{}'

# 4. Queue the finished video, then poll until it is done
curl -X POST https://zreela.brandavox.com/api/v1/stories/STORY_ID/renders \\
  -H "Authorization: Bearer zr_live_YOUR_KEY"
curl https://zreela.brandavox.com/api/v1/stories/STORY_ID/renders \\
  -H "Authorization: Bearer zr_live_YOUR_KEY"

# 5. Download the MP4 when the status says done
curl -L https://zreela.brandavox.com/api/v1/stories/STORY_ID/export?kind=video \\
  -H "Authorization: Bearer zr_live_YOUR_KEY" -o story.mp4`}</Code>
          <p className="text-sm text-text-muted leading-relaxed">
            Every answer uses the same shape:{' '}
            <code className="font-mono text-text-primary">{'{ "success": true, "data": { ... }, "error": null }'}</code>.
            Work that costs credits returns your updated balance in{' '}
            <code className="font-mono text-text-primary">meta.credits</code>.
            Renders run in the background: queueing returns <strong className="text-text-primary">202</strong> and
            you poll the status endpoint until it says <code className="font-mono text-text-primary">done</code> or{' '}
            <code className="font-mono text-text-primary">failed</code>. A failed render refunds its credit.
          </p>
        </Section>

        <Section title="Endpoints and credit costs">
          <div className="overflow-x-auto border border-border-custom rounded-card">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-custom text-text-muted font-mono uppercase tracking-wider">
                  <th className="px-4 py-3 font-semibold">Endpoint</th>
                  <th className="px-4 py-3 font-semibold">What it does</th>
                  <th className="px-4 py-3 font-semibold">Scope</th>
                  <th className="px-4 py-3 font-semibold">Cost</th>
                </tr>
              </thead>
              <tbody>
                {ENDPOINTS.map((e) => (
                  <tr key={`${e.method} ${e.path}`} className="border-b border-border-custom/60 last:border-0">
                    <td className="px-4 py-3 font-mono text-text-primary whitespace-nowrap">{e.method} {e.path}</td>
                    <td className="px-4 py-3 text-text-muted">{e.what}</td>
                    <td className="px-4 py-3 font-mono text-text-muted whitespace-nowrap">{e.scope}</td>
                    <td className="px-4 py-3 text-text-muted whitespace-nowrap">{e.cost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-text-muted leading-relaxed">
            Credits are charged only when the work succeeds. If generation fails, nothing is
            charged. Story scripts draw from your text credits, pictures from image credits,
            finished videos from render credits — the same pools as the studio, shown by{' '}
            <code className="font-mono text-text-primary">GET /api/v1/credits</code>.
          </p>
        </Section>

        <Section title="Keys and scopes">
          <p className="text-sm text-text-muted leading-relaxed">
            Keys belong to your workspace and can only ever reach your own stories and credits.
            Give each key only the scopes it needs, and revoke a key the moment it leaks —
            revocation takes effect immediately. Keys are stored hashed, so nobody can read
            a key back after creation, including us.
          </p>
          <ul className="text-sm text-text-muted space-y-2">
            {API_SCOPES.map((scope) => (
              <li key={scope}>
                <code className="font-mono text-text-primary">{scope}</code> — {SCOPE_DESCRIPTIONS[scope]}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Limits by plan">
          <div className="overflow-x-auto border border-border-custom rounded-card">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-custom text-text-muted font-mono uppercase tracking-wider">
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Requests / minute per key</th>
                  <th className="px-4 py-3 font-semibold">Requests / month</th>
                  <th className="px-4 py-3 font-semibold">Active keys</th>
                </tr>
              </thead>
              <tbody>
                {PLANS.map((plan) => (
                  <tr key={plan.id} className="border-b border-border-custom/60 last:border-0">
                    <td className="px-4 py-3 text-text-primary font-semibold">{plan.name}</td>
                    <td className="px-4 py-3 text-text-muted">{formatNgn(plan.priceNgnMonthly)}/month</td>
                    <td className="px-4 py-3 text-text-muted">{API_PLAN_LIMITS[plan.id].requestsPerMinute.toLocaleString('en-NG')}</td>
                    <td className="px-4 py-3 text-text-muted">{API_PLAN_LIMITS[plan.id].requestsPerMonth.toLocaleString('en-NG')}</td>
                    <td className="px-4 py-3 text-text-muted">{API_PLAN_LIMITS[plan.id].maxKeys}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-text-muted leading-relaxed">
            Every response carries{' '}
            <code className="font-mono text-text-primary">X-RateLimit-Limit</code>,{' '}
            <code className="font-mono text-text-primary">X-RateLimit-Remaining</code> and{' '}
            <code className="font-mono text-text-primary">X-RateLimit-Reset</code> headers.
            When you go over a limit you get <strong className="text-text-primary">429</strong> with a{' '}
            <code className="font-mono text-text-primary">Retry-After</code> header telling you how long to wait.
            Generation endpoints also have their own short-window limits per workspace, so one
            burst cannot drain a plan. Free workspaces share a daily image generation allowance
            across Zreela; when it is reached, image requests pause until the next day with a
            clear message and no charge. Paid plans are unaffected.
          </p>
          <p className="text-sm text-text-muted leading-relaxed">
            Paid plans are activated after confirmed payment (bank transfer) — see{' '}
            <Link href="/pricing" className="text-accent hover:underline">pricing</Link> for
            what each plan includes. Some features follow the plan: translation and voice
            cloning are paid-plan features, and Free renders and images carry the Zreela watermark.
          </p>
        </Section>

        <Section title="Errors">
          <p className="text-sm text-text-muted leading-relaxed">
            Errors come back as{' '}
            <code className="font-mono text-text-primary">{'{ "success": false, "data": null, "error": "...", "code": "..." }'}</code>{' '}
            with a message written for humans and a stable code for your code.
          </p>
          <div className="overflow-x-auto border border-border-custom rounded-card">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-custom text-text-muted font-mono uppercase tracking-wider">
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Meaning</th>
                </tr>
              </thead>
              <tbody>
                {ERRORS.map((e) => (
                  <tr key={e.code} className="border-b border-border-custom/60 last:border-0">
                    <td className="px-4 py-3 font-mono text-text-primary">{e.status}</td>
                    <td className="px-4 py-3 font-mono text-text-muted">{e.code}</td>
                    <td className="px-4 py-3 text-text-muted">{e.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Good practice">
          <ul className="text-sm text-text-muted space-y-2 list-disc pl-5 leading-relaxed">
            <li>Keep keys on your server, never in browser or mobile app code that ships to users.</li>
            <li>Use a separate key per app or environment, with the smallest scopes that work.</li>
            <li>Respect Retry-After and back off gently instead of retrying in a tight loop.</li>
            <li>Check GET /api/v1/usage to watch your monthly allowance before it runs out.</li>
            <li>The API accepts cross-origin calls, since it authenticates with your key and never cookies.</li>
          </ul>
          <p className="text-sm text-text-muted leading-relaxed">
            Ready when you are:{' '}
            <Link href="/register" className="text-accent hover:underline">create your workspace</Link>,
            make a key under Developer, and make your first call.
          </p>
        </Section>
      </main>

      <footer className="footer-shell border-t border-border-custom bg-surface py-10 text-xs text-text-muted">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <span>Zreela — a Brandavox Ltd product, Aba, Abia State, Nigeria.</span>
          <span className="flex gap-6">
            <Link href="/pricing" className="hover:text-text-primary">Pricing</Link>
            <Link href="/developers" className="hover:text-text-primary">Developers</Link>
            <Link href="/privacy" className="hover:text-text-primary">Privacy</Link>
            <Link href="/terms" className="hover:text-text-primary">Terms</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
