-- Zreela public developer API (owner approval 2026-12-13).
--
-- The api_keys table already exists from the init schema
-- (20260611000000) with row-level security scoped to the caller's
-- organisation; the public API needs no new tables:
--   * keys are stored only as SHA-256 hashes (hashed_key, unique),
--   * scopes live in the scopes jsonb column,
--   * last_used_at is stamped by /api/v1 on every call,
--   * rate-limit and usage counters live in the platform
--     organisation's feature_flags document, like the credit ledger.
-- This migration is therefore idempotent documentation plus the one
-- index the key lookup relies on, safe to run on a fresh database.

CREATE TABLE IF NOT EXISTS api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  hashed_key text NOT NULL UNIQUE,
  key_prefix text NOT NULL,
  last_used_at timestamptz,
  scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS api_keys_hashed_key_idx ON api_keys (hashed_key);
CREATE INDEX IF NOT EXISTS api_keys_organization_idx ON api_keys (organization_id);

ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
