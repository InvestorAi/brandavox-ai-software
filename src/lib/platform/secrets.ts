// Zreela — platform secrets store (Super Admin only).
// Location: src/lib/platform/secrets.ts
//
// Mirrors the Scrinus/Strasend admin-Integrations pattern: the owner pastes
// an AI provider API key into a Super-Admin-only field; the key is stored
// ENCRYPTED (AES-256-GCM) and is never returned by any API — callers only
// learn whether one is configured. Storage reuses the existing schema: a
// reserved platform organization (slug "zreela-platform", no members) whose
// feature_flags.flags jsonb carries the encrypted values, so no migration is
// needed and org-scoped RLS keeps every normal user out. All access goes
// through the service-role client from server code only.

import crypto from 'crypto';
import { createServiceClient } from '@/lib/supabase/service';

const PLATFORM_ORG_SLUG = 'zreela-platform';
const FLAGS_KEY = 'ai_provider_keys';

type EncryptedValue = { iv: string; tag: string; data: string; updatedAt: string };
type AiKeys = Record<string, EncryptedValue>;

function masterKey(): Buffer {
  // Owner action (audit 2026-12-13): confirm a dedicated
  // ZREELA_SECRETS_KEY is set in Vercel. The service-role fallback
  // keeps existing encrypted keys readable; removing it without
  // re-saving provider keys would orphan them, so it stays until
  // the owner confirms the dedicated key and re-saves.
  const secret = process.env.ZREELA_SECRETS_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!secret) throw new Error('No secrets master key configured (ZREELA_SECRETS_KEY).');
  return crypto.createHash('sha256').update(secret).digest();
}

function encrypt(plaintext: string): EncryptedValue {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', masterKey(), iv);
  const data = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
    updatedAt: new Date().toISOString(),
  };
}

function decrypt(value: EncryptedValue): string {
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    masterKey(),
    Buffer.from(value.iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(value.tag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(value.data, 'base64')),
    decipher.final(),
  ]).toString('utf8');
}

/** Super Admin gate: the signed-in user's email must be allow-listed. */
export function isPlatformAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.PLATFORM_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

async function platformOrgId(): Promise<string> {
  const supabase = createServiceClient();
  const { data: existing } = await supabase
    .from('organizations')
    .select('id')
    .eq('slug', PLATFORM_ORG_SLUG)
    .maybeSingle();
  if (existing?.id) return existing.id as string;
  const { data: created, error } = await supabase
    .from('organizations')
    .insert({ name: 'Zreela Platform', slug: PLATFORM_ORG_SLUG })
    .select('id')
    .single();
  if (error || !created) throw new Error(`platform org setup failed: ${error?.message ?? 'unknown'}`);
  return created.id as string;
}

async function readAiKeys(): Promise<AiKeys> {
  const supabase = createServiceClient();
  const orgId = await platformOrgId();
  const { data } = await supabase
    .from('feature_flags')
    .select('flags')
    .eq('organization_id', orgId)
    .maybeSingle();
  const flags = (data?.flags ?? {}) as Record<string, unknown>;
  return (flags[FLAGS_KEY] as AiKeys) ?? {};
}

async function writeAiKeys(keys: AiKeys): Promise<void> {
  const supabase = createServiceClient();
  const orgId = await platformOrgId();
  // Atomic single-key merge (post-migration) so a concurrent ledger
  // write sharing this document cannot clobber the encrypted keys.
  const { error: rpcError } = await supabase.rpc('zreela_platform_flags_set', {
    p_org: orgId,
    p_key: FLAGS_KEY,
    p_value: keys,
  });
  if (!rpcError) return;
  const { data } = await supabase
    .from('feature_flags')
    .select('flags')
    .eq('organization_id', orgId)
    .maybeSingle();
  const flags = { ...((data?.flags ?? {}) as Record<string, unknown>), [FLAGS_KEY]: keys };
  const { error } = await supabase
    .from('feature_flags')
    .upsert({ organization_id: orgId, flags }, { onConflict: 'organization_id' });
  if (error) throw new Error('storing the key failed');
}

// Short in-process cache so generation calls don't hit the DB every time.
let cache: { at: number; keys: AiKeys } | null = null;
async function readAiKeysCached(): Promise<AiKeys> {
  if (cache && Date.now() - cache.at < 60_000) return cache.keys;
  const keys = await readAiKeys();
  cache = { at: Date.now(), keys };
  return keys;
}

/** Decrypted provider key from the store, or null. Server-side only. */
export async function getStoredProviderKey(provider: string): Promise<string | null> {
  try {
    const keys = await readAiKeysCached();
    const entry = keys[provider];
    if (!entry) return null;
    const value = decrypt(entry).trim();
    return value.length > 10 ? value : null;
  } catch {
    return null;
  }
}

export async function providerKeyStatus(
  provider: string,
): Promise<{ configured: boolean; updatedAt: string | null }> {
  const keys = await readAiKeys();
  const entry = keys[provider];
  return { configured: Boolean(entry), updatedAt: entry?.updatedAt ?? null };
}

export async function setStoredProviderKey(provider: string, apiKey: string): Promise<void> {
  const keys = await readAiKeys();
  keys[provider] = encrypt(apiKey.trim());
  await writeAiKeys(keys);
  cache = null;
}

export async function clearStoredProviderKey(provider: string): Promise<void> {
  const keys = await readAiKeys();
  delete keys[provider];
  await writeAiKeys(keys);
  cache = null;
}
