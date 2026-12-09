// Account setup completion (self-heal for orphaned accounts)
// Location: src/lib/account-setup.ts
//
// During the registration outage fixed on 2026-12-09, some accounts
// were created in the auth backend but their organisation + profile
// rows were never written (the writes failed after the auth user
// existed). Those accounts sign in fine but are stuck at "account
// setup is incomplete" on every story route, and signing in alone
// never heals them because the registration route is the only place
// that wrote the rows.
//
// ensureAccountSetup() performs exactly the writes the registration
// route performs — organisation, profile, owner link, feature flags —
// for a signed-in user who is missing them, so an orphaned account
// completes its setup the next time it reaches a gated route.
//
// Idempotent and race-safe:
//  - a profile that already exists is returned untouched;
//  - users.id is the primary key and organizations.slug /
//    feature_flags.organization_id are unique, so if two requests
//    race, the loser's profile insert fails, its just-created
//    organisation is removed again, and the winner's rows are
//    re-read and returned.
//
// The original organisation name/industry a user typed at signup was
// never stored on the auth user, so a healed organisation is named
// from the account's full name. The plan defaults to 'starter', the
// registration form's own default.

import type { User } from '@supabase/supabase-js';
import { createServiceClient } from '@/lib/supabase/service';

const HEAL_PLAN = 'starter' as const;

function slugBase(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function ensureAccountSetup(user: User): Promise<string | null> {
  const service = createServiceClient();

  // Fast path: the profile already exists — nothing to heal.
  const { data: existing } = await service
    .from('users')
    .select('organization_id')
    .eq('id', user.id)
    .maybeSingle();

  if (existing?.organization_id) {
    return existing.organization_id as string;
  }

  const email = user.email ?? '';
  const fullName =
    (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
    email.split('@')[0] ||
    'Zreela User';
  const orgName = `${fullName}'s Studio`;
  // Same slug shape as the registration route: cleaned name + suffix.
  const slug = `${slugBase(orgName) || 'studio'}-${Math.random().toString(36).substring(2, 6)}`;

  // 1. Create the organisation (mirrors registration step 2).
  const { data: org, error: orgError } = await service
    .from('organizations')
    .insert({ name: orgName, slug, plan: HEAL_PLAN })
    .select('id')
    .single();

  if (orgError || !org) {
    return null;
  }

  // 2. Create the profile (mirrors registration step 3).
  const { error: userError } = await service.from('users').insert({
    id: user.id,
    email,
    full_name: fullName,
    role: 'owner',
    organization_id: org.id,
  });

  if (userError) {
    // Another request healed this account first (or the profile
    // appeared meanwhile): remove the organisation just created so it
    // does not linger empty, then return the winner's organisation.
    await service.from('organizations').delete().eq('id', org.id);
    const { data: winner } = await service
      .from('users')
      .select('organization_id')
      .eq('id', user.id)
      .maybeSingle();
    return (winner?.organization_id as string) ?? null;
  }

  // 3. Link the organisation owner (mirrors registration step 4).
  await service.from('organizations').update({ owner_id: user.id }).eq('id', org.id);

  // 4. Feature flags for the plan (mirrors registration step 5).
  await service.from('feature_flags').insert({
    organization_id: org.id,
    flags: {
      // The 'starter' row of the registration route's flag matrix.
      AI_STUDIO: true,
      CRM_INTELLIGENCE: true,
      CAMPAIGN_PLANNER: true,
      CONTENT_CALENDAR: true,
      COLLABORATION_HUB: false,
      DEVELOPER_PORTAL: false,
      MEMORY_ENGINE: true,
      RECOVERY_AGENT: false,
      ADVANCED_ANALYTICS: false,
      WHITE_LABEL: false,
    },
  });

  return org.id as string;
}
