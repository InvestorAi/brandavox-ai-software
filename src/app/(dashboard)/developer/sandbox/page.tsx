// Zreela API sandbox — try the public API with your own key.
// Location: src/app/(dashboard)/developer/sandbox/page.tsx
//
// Real calls only: paste a key you created under Developer and this
// page calls /api/v1 exactly as your app would. The key stays in
// this browser tab and is sent only to Zreela's own API.

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Play, Terminal } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';

const CALLS = [
  { label: 'GET /api/v1/credits', method: 'GET', path: '/api/v1/credits' },
  { label: 'GET /api/v1/usage', method: 'GET', path: '/api/v1/usage' },
  { label: 'GET /api/v1/stories', method: 'GET', path: '/api/v1/stories?limit=5' },
  { label: 'GET /api/v1/voices', method: 'GET', path: '/api/v1/voices' },
] as const;

export default function ApiSandboxPage() {
  const [apiKey, setApiKey] = useState('');
  const [call, setCall] = useState<(typeof CALLS)[number]>(CALLS[0]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function run() {
    if (!apiKey.trim() || running) return;
    setRunning(true);
    setResult(null);
    try {
      const res = await fetch(call.path, {
        method: call.method,
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
      });
      const text = await res.text();
      let pretty = text;
      try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch { /* keep raw */ }
      const rate = res.headers.get('x-ratelimit-remaining');
      setResult(
        `HTTP ${res.status}${rate ? ` · rate limit remaining: ${rate}` : ''}\n\n${pretty.slice(0, 6000)}`
      );
    } catch {
      setResult('The call could not be made. Check your connection and try again.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader
        title="API Sandbox"
        description="Try the public API with a key from your workspace. These are real calls against your own balance and stories — the read-only calls below cost no credits."
      />

      <section className="bg-surface border border-border-custom rounded-card p-5 space-y-4">
        <h2 className="font-display font-bold text-text-primary flex items-center gap-2">
          <Terminal className="w-4 h-4 text-accent" /> Make a call
        </h2>
        <input
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="Paste your API key (zr_live_…)"
          type="password"
          autoComplete="off"
          className="w-full bg-background border border-border-custom rounded-badge px-3 py-2.5 text-sm font-mono text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/60"
        />
        <div className="flex flex-wrap gap-2">
          {CALLS.map((c) => (
            <button
              key={c.label}
              onClick={() => setCall(c)}
              className={`text-xs font-mono px-3 py-2 rounded-badge border transition-colors ${
                call.label === c.label
                  ? 'bg-accent text-white border-accent'
                  : 'bg-background text-text-muted border-border-custom hover:text-text-primary'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <button
          onClick={run}
          disabled={!apiKey.trim() || running}
          className="inline-flex items-center gap-1.5 bg-accent hover:bg-accent-hover disabled:opacity-50 text-white text-xs font-mono uppercase tracking-wider px-4 py-2.5 rounded-badge"
        >
          <Play className="w-3.5 h-3.5" /> {running ? 'Calling…' : 'Send request'}
        </button>
        <p className="text-xs text-text-muted">
          No key yet? Create one under{' '}
          <Link href="/developer" className="text-accent hover:underline">Developer</Link>. Full
          reference, costs and limits are in the{' '}
          <Link href="/developers" target="_blank" className="text-accent hover:underline">documentation</Link>.
        </p>
      </section>

      {result && (
        <section className="space-y-2">
          <h2 className="font-display font-bold text-text-primary">Response</h2>
          <pre className="bg-surface border border-border-custom rounded-card p-4 text-xs leading-relaxed overflow-x-auto text-text-primary font-mono whitespace-pre-wrap break-words">
            {result}
          </pre>
        </section>
      )}
    </div>
  );
}
