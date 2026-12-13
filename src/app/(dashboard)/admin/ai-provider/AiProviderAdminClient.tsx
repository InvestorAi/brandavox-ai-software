// Zreela — Super Admin: AI provider keys (Integrations).
// Location: src/app/(dashboard)/admin/ai-provider/page.tsx
//
// The owner pastes provider keys here (created on his own device): the
// Groq API key for story generation and the Pollinations token for image
// generation (a registered token removes the free-tier watermark and
// raises rate limits). Keys are stored encrypted server-side and never
// shown back — this page only reports whether each is configured.
// Non-Super-Admin accounts get a plain refusal from the API and see the
// notice below.

'use client';

import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, Trash2 } from 'lucide-react';

type Status = { configured: boolean; updatedAt: string | null };

function ProviderKeyCard(props: {
  provider: string;
  title: string;
  description: string;
  fieldLabel: string;
  placeholder: string;
  configuredText: string;
  notConfiguredText: string;
  savedText: string;
  onDenied: () => void;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [apiKey, setApiKey] = useState('');
  // Reveal applies only to the key being typed/pasted, so it can be
  // checked before saving. A previously saved key is never sent back
  // to this page and cannot be revealed.
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/ai-provider-key?provider=${props.provider}`);
    if (res.status === 401 || res.status === 403) {
      props.onDenied();
      return;
    }
    const json = await res.json();
    if (json.success) setStatus(json.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.provider]);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!apiKey.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/ai-provider-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: props.provider, apiKey }),
      });
      const json = await res.json();
      if (json.success) {
        setStatus(json.data);
        setApiKey('');
        setShowKey(false);
        setMessage(props.savedText);
      } else {
        setMessage(json.error || 'Could not save the key.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/ai-provider-key?provider=${props.provider}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        setStatus(json.data);
        setMessage('Key removed.');
      } else {
        setMessage(json.error || 'Could not remove the key.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg border border-border p-4 space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold">{props.title}</h2>
        <p className="text-sm text-text-muted">{props.description}</p>
      </div>

      <div className="flex items-center gap-2 text-sm">
        <ShieldCheck className="w-4 h-4 text-accent" />
        {status === null
          ? 'Checking…'
          : status.configured
            ? `${props.configuredText}${status.updatedAt ? ` (saved ${new Date(status.updatedAt).toLocaleString()})` : ''}.`
            : props.notConfiguredText}
      </div>

      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-text-muted">{props.fieldLabel}</span>
        <span className="relative block">
          <input
            type={showKey ? 'text' : 'password'}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={props.placeholder}
            autoComplete="off"
            className="w-full rounded-md border border-border bg-transparent px-3 py-2 pr-16 text-sm outline-none focus:border-accent"
          />
          <button
            type="button"
            onClick={() => setShowKey((v) => !v)}
            aria-label={showKey ? 'Hide key' : 'Show key'}
            className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded px-1.5 py-1 text-xs text-text-muted hover:text-text"
          >
            {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showKey ? 'Hide' : 'Show'}
          </button>
        </span>
      </label>

      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={busy || !apiKey.trim()}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? 'Saving…' : status?.configured ? 'Replace key' : 'Save key'}
        </button>
        {status?.configured && (
          <button
            onClick={remove}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" /> Remove
          </button>
        )}
      </div>

      {message && <p className="text-sm text-text-muted">{message}</p>}
    </div>
  );
}

function GenerationCapCard({ onDenied }: { onDenied: () => void }) {
  const [status, setStatus] = useState<{
    date: string; used: number; cap: number; remaining: number;
    paused: boolean; lowBalance: boolean;
  } | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch('/api/admin/generation-cap');
      if (res.status === 401 || res.status === 403) { onDenied(); return; }
      const json = await res.json();
      if (json.success) setStatus(json.data);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <h2 className="font-semibold flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-accent" /> Free generation guardrail
      </h2>
      {status ? (
        <>
          <p className="text-sm">
            Today ({status.date}, Africa/Lagos):{' '}
            <strong>{status.used} of {status.cap}</strong> free images used ·{' '}
            {status.remaining} remaining.
          </p>
          {status.paused ? (
            <p className="text-sm font-medium text-red-500">
              Cap reached — free image generation is paused until tomorrow. Paid plans
              are unaffected.
            </p>
          ) : status.lowBalance ? (
            <p className="text-sm font-medium text-amber-500">
              Low — free generation will pause soon today. Check the provider balance
              manually and consider topping up or raising the cap.
            </p>
          ) : (
            <p className="text-sm text-text-muted">Healthy.</p>
          )}
          <p className="text-xs text-text-muted">
            Change the daily limit with the ZREELA_FREE_IMAGE_DAILY_CAP environment
            variable (default 40; 0 pauses free generation completely). Provider
            balance is checked manually in the provider dashboard — keys never leave
            the server.
          </p>
        </>
      ) : (
        <p className="text-sm text-text-muted">Loading…</p>
      )}
    </div>
  );
}

export default function AiProviderAdminClient() {
  const [denied, setDenied] = useState(false);

  if (denied) {
    return (
      <div className="space-y-3">
        <h1 className="text-xl font-semibold">AI Provider</h1>
        <p className="text-sm text-text-muted">This page is for Super Admin accounts only.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-xl">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-accent" /> AI Provider API Keys
        </h1>
        <p className="text-sm text-text-muted">
          Paste each provider key here once — keys are stored encrypted and never displayed
          again.
        </p>
      </div>

      <ProviderKeyCard
        provider="groq"
        title="Groq — story generation"
        description="Story generation runs on Groq."
        fieldLabel="Groq API key"
        placeholder="Paste the key from the Groq console"
        configuredText="A Groq key is configured"
        notConfiguredText="No Groq key configured yet — story generation is in demo mode until one is saved."
        savedText="Key saved. Story generation now uses your Groq account."
        onDenied={() => setDenied(true)}
      />

      <ProviderKeyCard
        provider="pollinations"
        title="Pollinations — image generation"
        description="Image generation runs on Pollinations. With a saved key it uses your Pollinations account (no watermark, higher-quality models) and is charged in pollen — free quest pollen counts, but a zero balance is refused. Without a key, images generate on the anonymous tier (watermarked)."
        fieldLabel="Pollinations API token"
        placeholder="Paste the token from your Pollinations account"
        configuredText="A Pollinations token is configured — image generation uses your account"
        notConfiguredText="No Pollinations token configured yet — image generation runs on the anonymous free tier (watermarked, slower)."
        savedText="Token saved. Image generation now uses your Pollinations account — no watermark, charged in pollen (claim free quest pollen if your balance is zero)."
        onDenied={() => setDenied(true)}
      />

      <GenerationCapCard onDenied={() => setDenied(true)} />
    </div>
  );
}
