// Zreela Developer page — API keys for this workspace.
// Location: src/app/(dashboard)/developer/page.tsx
//
// Public developer API (owner approval 2026-12-13): every workspace
// creates, scopes and revokes its own keys here. Keys are shown once.
// Full documentation lives at /developers.

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, ExternalLink, Key, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { API_SCOPES, SCOPE_DESCRIPTIONS, type ApiScope } from '@/lib/api/public-core';

interface ApiKeyRow {
  id: string;
  name: string;
  key_prefix: string;
  last_used_at: string | null;
  scopes: string[];
  created_at: string;
}

interface UsageData {
  plan: { id: string; name: string };
  limits: { requestsPerMinute: number; requestsPerMonth: number; maxKeys: number };
  usage: { period: string; requestsThisMonth: number } | null;
}

export default function DeveloperPage() {
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<ApiScope[]>([...API_SCOPES]);
  const [creating, setCreating] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [keysRes, usageRes] = await Promise.all([
        fetch('/api/developer/keys'),
        fetch('/api/developer/usage'),
      ]);
      const keysJson = await keysRes.json().catch(() => null);
      const usageJson = await usageRes.json().catch(() => null);
      if (keysJson?.success) setKeys(keysJson.data ?? []);
      else setError(keysJson?.error || 'Could not load your API keys.');
      if (usageJson?.success) setUsage(usageJson.data);
    } catch {
      setError('Could not load your API keys. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!cancelled) await load();
    })();
    return () => { cancelled = true; };
  }, [load]);

  const toggleScope = (scope: ApiScope) =>
    setScopes((prev) => (prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]));

  async function createKey() {
    if (!name.trim() || creating) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/developer/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), scopes }),
      });
      const json = await res.json().catch(() => null);
      if (!json?.success) {
        setError(json?.error || 'Could not create the API key.');
        return;
      }
      setNewSecret(json.data.secret_key);
      setName('');
      await load();
    } catch {
      setError('Could not create the API key. Check your connection and try again.');
    } finally {
      setCreating(false);
    }
  }

  async function revokeKey(id: string) {
    setRevokingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/developer/keys?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const json = await res.json().catch(() => null);
      if (!json?.success) {
        setError(json?.error || 'Could not revoke that key.');
        return;
      }
      setKeys((prev) => prev.filter((k) => k.id !== id));
    } catch {
      setError('Could not revoke that key. Check your connection and try again.');
    } finally {
      setRevokingId(null);
    }
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader
        title="Developer API"
        description="Build story videos into your own app. Create a key, send it as a bearer token, and use the same credits as the studio."
        actions={
          <Link
            href="/developers"
            target="_blank"
            className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-accent hover:underline"
          >
            Full documentation <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        }
      />

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 text-red-300 rounded-card px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {usage && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Plan', value: usage.plan.name },
            { label: 'Requests this month', value: usage.usage ? `${usage.usage.requestsThisMonth.toLocaleString('en-NG')} / ${usage.limits.requestsPerMonth.toLocaleString('en-NG')}` : '—' },
            { label: 'Per minute, per key', value: usage.limits.requestsPerMinute.toLocaleString('en-NG') },
            { label: 'Active keys', value: `${keys.length} / ${usage.limits.maxKeys}` },
          ].map((stat) => (
            <div key={stat.label} className="bg-surface border border-border-custom rounded-card p-4">
              <p className="text-[11px] font-mono uppercase tracking-wider text-text-muted">{stat.label}</p>
              <p className="text-lg font-display font-bold text-text-primary mt-1">{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {newSecret && (
        <div className="border border-accent/50 bg-accent/10 rounded-card p-5 space-y-3">
          <p className="text-sm font-semibold text-text-primary">Copy your new key now — it is shown only once.</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-background border border-border-custom rounded-badge px-3 py-2 text-xs font-mono text-text-primary break-all">
              {newSecret}
            </code>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(newSecret).catch(() => undefined);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 bg-accent hover:bg-accent-hover text-white text-xs font-mono uppercase tracking-wider px-3 py-2 rounded-badge"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-xs text-text-muted">
            Keep it on your server, never in browser or mobile app code. If it leaks, revoke it below and create a new one.
          </p>
          <button onClick={() => setNewSecret(null)} className="text-xs font-mono uppercase tracking-wider text-text-muted hover:text-text-primary">
            I have saved it
          </button>
        </div>
      )}

      <section className="bg-surface border border-border-custom rounded-card p-5 space-y-4">
        <h2 className="font-display font-bold text-text-primary flex items-center gap-2">
          <Plus className="w-4 h-4 text-accent" /> Create a key
        </h2>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Key name, e.g. My channel app"
          maxLength={80}
          className="w-full bg-background border border-border-custom rounded-badge px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/60"
        />
        <div className="grid md:grid-cols-2 gap-2">
          {API_SCOPES.map((scope) => (
            <label key={scope} className="flex items-start gap-2.5 text-sm text-text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={scopes.includes(scope)}
                onChange={() => toggleScope(scope)}
                className="mt-1 accent-current"
              />
              <span>
                <code className="font-mono text-text-primary text-xs">{scope}</code>
                <span className="block text-xs">{SCOPE_DESCRIPTIONS[scope]}</span>
              </span>
            </label>
          ))}
        </div>
        <button
          onClick={createKey}
          disabled={!name.trim() || scopes.length === 0 || creating}
          className="bg-accent hover:bg-accent-hover disabled:opacity-50 text-white text-xs font-mono uppercase tracking-wider px-4 py-2.5 rounded-badge"
        >
          {creating ? 'Creating…' : 'Create API key'}
        </button>
        {scopes.length === 0 && <p className="text-xs text-text-muted">Pick at least one scope.</p>}
      </section>

      <section className="space-y-3">
        <h2 className="font-display font-bold text-text-primary flex items-center gap-2">
          <Key className="w-4 h-4 text-accent" /> Your keys
        </h2>
        {loading ? (
          <p className="text-sm text-text-muted">Loading…</p>
        ) : keys.length === 0 ? (
          <p className="text-sm text-text-muted">
            No keys yet. Create one above, then make your first call — the{' '}
            <Link href="/developers" target="_blank" className="text-accent hover:underline">documentation</Link>{' '}
            has a copy-and-paste quickstart.
          </p>
        ) : (
          <div className="space-y-2">
            {keys.map((key) => (
              <div key={key.id} className="bg-surface border border-border-custom rounded-card px-4 py-3 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-48">
                  <p className="text-sm font-semibold text-text-primary">{key.name}</p>
                  <p className="text-xs font-mono text-text-muted">
                    {key.key_prefix}… · created {new Date(key.created_at).toLocaleDateString('en-NG')}
                    {key.last_used_at
                      ? ` · last used ${new Date(key.last_used_at).toLocaleString('en-NG')}`
                      : ' · never used'}
                  </p>
                  <p className="text-[11px] font-mono text-text-muted mt-1">{(key.scopes ?? []).join('  ')}</p>
                </div>
                <button
                  onClick={() => revokeKey(key.id)}
                  disabled={revokingId === key.id}
                  className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-red-300 hover:text-red-200 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" /> {revokingId === key.id ? 'Revoking…' : 'Revoke'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-surface border border-border-custom rounded-card p-5 space-y-3">
        <h2 className="font-display font-bold text-text-primary">First call</h2>
        <pre className="bg-background border border-border-custom rounded-card p-4 text-xs leading-relaxed overflow-x-auto text-text-primary font-mono whitespace-pre">{`curl https://zreela.brandavox.com/api/v1/credits \\
  -H "Authorization: Bearer zr_live_YOUR_KEY"`}</pre>
        <p className="text-xs text-text-muted">
          Or try it right here in the{' '}
          <Link href="/developer/sandbox" className="text-accent hover:underline">API sandbox</Link>{' '}
          with a key you just created.
        </p>
      </section>
    </div>
  );
}
