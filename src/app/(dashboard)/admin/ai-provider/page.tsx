// Zreela — Super Admin: AI provider key (Integrations).
// Location: src/app/(dashboard)/admin/ai-provider/page.tsx
//
// The owner pastes the Groq API key here (created on his own device). The
// key is stored encrypted server-side and never shown back — this page only
// reports whether one is configured. Non-Super-Admin accounts get a plain
// refusal from the API and see the notice below.

'use client';

import { useCallback, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Trash2 } from 'lucide-react';

type Status = { configured: boolean; updatedAt: string | null };

export default function AiProviderAdminPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [denied, setDenied] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/ai-provider-key');
    if (res.status === 401 || res.status === 403) {
      setDenied(true);
      return;
    }
    const json = await res.json();
    if (json.success) setStatus(json.data);
  }, []);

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
        body: JSON.stringify({ apiKey }),
      });
      const json = await res.json();
      if (json.success) {
        setStatus(json.data);
        setApiKey('');
        setMessage('Key saved. Story generation now uses your Groq account.');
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
      const res = await fetch('/api/admin/ai-provider-key', { method: 'DELETE' });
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
          <KeyRound className="w-5 h-5 text-accent" /> AI Provider API Key
        </h1>
        <p className="text-sm text-text-muted">
          Story generation runs on Groq. Paste the API key here once — it is stored encrypted and
          never displayed again.
        </p>
      </div>

      <div className="rounded-lg border border-border p-4 space-y-4">
        <div className="flex items-center gap-2 text-sm">
          <ShieldCheck className="w-4 h-4 text-accent" />
          {status === null
            ? 'Checking…'
            : status.configured
              ? `A Groq key is configured${status.updatedAt ? ` (saved ${new Date(status.updatedAt).toLocaleString()})` : ''}.`
              : 'No Groq key configured yet — story generation is in demo mode until one is saved.'}
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-text-muted">Groq API key</span>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Paste the key from the Groq console"
            autoComplete="off"
            className="w-full rounded-md border border-border bg-transparent px-3 py-2 text-sm outline-none focus:border-accent"
          />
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
    </div>
  );
}
