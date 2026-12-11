'use client';

// Integrations — honest state (studio sweep 2026-12-11). The previous
// page showed Slack/Mailchimp as "Connected", toggled fake connections
// with an alert, and pre-filled example email-provider credentials that
// were never sent anywhere. No third-party integrations exist yet.

import React from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Plug } from 'lucide-react';

export default function IntegrationsPage() {
  return (
    <div className="space-y-8 font-sans text-xs">
      <PageHeader
        title="Integrations"
        description="Connections to the other tools you use."
      />
      <div className="bg-surface border border-border-custom p-8 rounded-card max-w-2xl space-y-4">
        <div className="flex items-center gap-2">
          <Plug className="w-5 h-5 text-accent" />
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-text-primary">
            Coming soon
          </h3>
        </div>
        <p className="text-text-muted leading-relaxed">
          No third-party integrations are connected to your workspace yet — nothing here is linked
          to Slack, Drive, Notion or any email provider, and this page will not claim otherwise.
          Account emails (confirmation and password reset) are handled by the platform itself.
          When integrations ship, they will appear here with a real connect flow.
        </p>
      </div>
    </div>
  );
}
