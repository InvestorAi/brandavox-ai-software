// Zreela API — Developer API keys for the signed-in workspace.
// Location: src/app/api/developer/keys/route.ts
//
// Owner approval 2026-12-13: the developer API is public, so every
// signed-in workspace manages its own keys here (this route was
// Super-Admin-gated during the security sweep; the other
// /api/developer/* internals — webhooks, email config, security
// stats, db prune — stay Super-Admin-only).
//
// Rules: keys are shown once at creation, stored only as SHA-256
// hashes, scoped, capped per plan, and only ever listed or revoked
// inside the caller's own workspace.

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { requireStoryAccess } from '@/lib/story/access';
import { getOrgPlan, isMissingRpc } from '@/lib/credits/server';
import { hashApiKey } from '@/lib/api/public';
import {
  KEY_PREFIX,
  apiLimitsForPlan,
  keyDisplayPrefix,
  normaliseScopes,
} from '@/lib/api/public-core';
import { readMockDb, writeMockDb, type MockApiKey } from '@/lib/utils/mockDb';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function fail(status: number, error: string) {
  return NextResponse.json({ success: false, data: null, error }, { status });
}

export async function GET() {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;
  try {
    if (!isSupabaseConfigured()) {
      const db = readMockDb();
      const keys = db.apiKeys
        .filter((k) => k.organization_id === access.organizationId)
        .map((k) => {
          const { hashed_key, ...rest } = k;
          void hashed_key;
          return rest;
        });
      return NextResponse.json({ success: true, data: keys, error: null });
    }
    const supabase = createServiceClient();
    const { data: keys, error } = await supabase
      .from('api_keys')
      .select('id, name, key_prefix, last_used_at, scopes, created_at')
      .eq('organization_id', access.organizationId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return NextResponse.json({ success: true, data: keys ?? [], error: null });
  } catch (err) {
    console.error('Error fetching API keys:', err);
    return fail(500, 'Could not load your API keys. Please try again.');
  }
}

export async function POST(request: NextRequest) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;
  try {
    const body = await request.json().catch(() => ({}));
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) return fail(400, 'Give the key a name so you can recognise it later.');
    if (name.length > 80) return fail(400, 'Keep the key name under 80 characters.');
    const scopes = normaliseScopes(body?.scopes);
    if (scopes.length === 0) {
      return fail(400, 'Pick at least one scope for this key.');
    }

    const rawKey = `${KEY_PREFIX}${crypto.randomBytes(24).toString('hex')}`;
    const hashedKey = hashApiKey(rawKey);
    const keyPrefix = keyDisplayPrefix(rawKey);

    if (!isSupabaseConfigured()) {
      const db = readMockDb();
      const newKey: MockApiKey = {
        id: `key-${crypto.randomUUID()}`,
        organization_id: access.organizationId,
        name,
        hashed_key: hashedKey,
        key_prefix: keyPrefix,
        last_used_at: null,
        scopes,
        created_at: new Date().toISOString(),
      };
      db.apiKeys.unshift(newKey);
      writeMockDb(db);
      const { hashed_key, ...rest } = newKey;
      void hashed_key;
      return NextResponse.json({
        success: true,
        data: { ...rest, secret_key: rawKey },
        error: null,
      });
    }

    const plan = await getOrgPlan(access.organizationId);
    const limits = apiLimitsForPlan(plan.id);
    const supabase = createServiceClient();
    // Atomic cap enforcement under an organisation-row lock
    // (post-migration); count-then-insert only as legacy fallback.
    // api_keys is server-only at the database since the lock-down,
    // so all access here is service-role, scoped to the caller's
    // organisation resolved from their session.
    const { data: rpcRows, error: rpcError } = await supabase.rpc('zreela_create_api_key', {
      p_org: access.organizationId,
      p_name: name,
      p_hashed_key: hashedKey,
      p_key_prefix: keyPrefix,
      p_scopes: scopes,
      p_max_keys: limits.maxKeys,
    });
    let key: Record<string, unknown> | null = null;
    if (!rpcError) {
      key = (Array.isArray(rpcRows) ? rpcRows[0] : rpcRows) ?? null;
      if (!key) {
        return fail(
          403,
          `Your ${plan.name} plan allows ${limits.maxKeys} active API keys. Revoke one you no longer use, or upgrade your plan for more.`
        );
      }
    } else if (isMissingRpc(rpcError)) {
      const { count, error: countError } = await supabase
        .from('api_keys')
        .select('id', { count: 'exact', head: true })
        .eq('organization_id', access.organizationId);
      if (countError) throw countError;
      if ((count ?? 0) >= limits.maxKeys) {
        return fail(
          403,
          `Your ${plan.name} plan allows ${limits.maxKeys} active API keys. Revoke one you no longer use, or upgrade your plan for more.`
        );
      }
      const { data: inserted, error: insertError } = await supabase
        .from('api_keys')
        .insert({
          organization_id: access.organizationId,
          name,
          hashed_key: hashedKey,
          key_prefix: keyPrefix,
          scopes,
        })
        .select('id, name, key_prefix, last_used_at, scopes, created_at')
        .single();
      if (insertError) throw insertError;
      key = inserted;
    } else {
      throw rpcError;
    }

    // The raw key is returned exactly once, here. Only its hash is stored.
    return NextResponse.json({
      success: true,
      data: { ...key, secret_key: rawKey },
      error: null,
    });
  } catch (err) {
    console.error('Error creating API key:', err);
    return fail(500, 'Could not create the API key. Please try again.');
  }
}

export async function DELETE(request: NextRequest) {
  const access = await requireStoryAccess();
  if (!access.ok) return access.response;
  try {
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return fail(400, 'Key ID is required for revocation.');

    if (!isSupabaseConfigured()) {
      const db = readMockDb();
      const before = db.apiKeys.length;
      db.apiKeys = db.apiKeys.filter(
        (k) => !(k.id === id && k.organization_id === access.organizationId)
      );
      if (db.apiKeys.length === before) return fail(404, 'API key not found.');
      writeMockDb(db);
      return NextResponse.json({ success: true, data: { id }, error: null });
    }

    const supabase = createServiceClient();
    const { data: deleted, error } = await supabase
      .from('api_keys')
      .delete()
      .eq('id', id)
      .eq('organization_id', access.organizationId)
      .select('id');
    if (error) throw error;
    if (!deleted || deleted.length === 0) return fail(404, 'API key not found.');
    return NextResponse.json({ success: true, data: { id }, error: null });
  } catch (err) {
    console.error('Error revoking API key:', err);
    return fail(500, 'Could not revoke the API key. Please try again.');
  }
}
