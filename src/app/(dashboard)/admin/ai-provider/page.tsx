// Zreela — Super Admin: AI provider keys (Integrations).
// Location: src/app/(dashboard)/admin/ai-provider/page.tsx
//
// Server-gated (audit 2026-12-13, H3): the provider names and key
// forms live in a client component that is only rendered after the
// server confirms a Super Admin session. Non-admins are redirected
// before that component — and its JS chunk — is ever sent.

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { isPlatformAdmin } from '@/lib/platform/secrets';
import AiProviderAdminClient from './AiProviderAdminClient';

export const dynamic = 'force-dynamic';

export default async function AiProviderAdminPage() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect('/login');
    if (!isPlatformAdmin(user.email)) redirect('/overview');
  }
  return <AiProviderAdminClient />;
}
