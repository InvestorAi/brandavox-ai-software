// Zreela Story Studio — service-role story store (render worker API only).
// Location: src/lib/story/service-store.ts
//
// The user-facing store (store.ts) is scoped to the signed-in user's
// organization. The render worker is a trusted backend process: it talks to
// the internal API with a bearer token, and these helpers read/write story
// rows across organizations using the service-role client. Never import this
// from a user-facing route. Row mapping mirrors store.ts exactly.

import { createServiceClient } from '@/lib/supabase/service';
import type { StoryProject } from './types';

const TABLE = 'story_projects';

interface StoryProjectRow {
  id: string;
  organization_id: string;
  title: string;
  status: string;
  platform: string;
  aspect_ratio: string;
  data: StoryProject;
  created_at: string;
  updated_at: string;
}

function rowToProject(row: StoryProjectRow): StoryProject {
  return {
    ...row.data,
    id: row.id,
    organization_id: row.organization_id,
    title: row.title,
    status: row.status as StoryProject['status'],
    platform: row.platform as StoryProject['platform'],
    aspectRatio: row.aspect_ratio as StoryProject['aspectRatio'],
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** Stories whose render job is queued, oldest first. */
export async function listQueuedStories(limit = 5): Promise<StoryProject[]> {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .eq('data->renderJob->>state', 'queued')
    .order('updated_at', { ascending: true })
    .limit(limit);
  if (error) throw new Error(`listQueuedStories failed: ${error.message}`);
  return ((data ?? []) as StoryProjectRow[]).map(rowToProject);
}

export async function getStoryById(id: string): Promise<StoryProject | null> {
  const supabase = createServiceClient();
  const { data, error } = await supabase.from(TABLE).select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`getStoryById failed: ${error.message}`);
  if (!data) return null;
  return rowToProject(data as StoryProjectRow);
}

export async function saveStory(story: StoryProject): Promise<StoryProject> {
  const supabase = createServiceClient();
  const stamped: StoryProject = { ...story, updated_at: new Date().toISOString() };
  const row = {
    id: stamped.id,
    organization_id: stamped.organization_id,
    title: stamped.title,
    status: stamped.status,
    platform: stamped.platform,
    aspect_ratio: stamped.aspectRatio,
    data: stamped,
    updated_at: stamped.updated_at,
  };
  const { data, error } = await supabase
    .from(TABLE)
    .upsert(row, { onConflict: 'id' })
    .select('*')
    .single();
  if (error) throw new Error(`saveStory failed: ${error.message}`);
  return rowToProject(data as StoryProjectRow);
}

/**
 * Atomically claim a queued job: the update only lands while the
 * stored state is still 'queued', so two workers cannot both claim
 * the same render. Returns the claimed story or null.
 */
export async function claimQueuedStory(story: StoryProject): Promise<StoryProject | null> {
  const supabase = createServiceClient();
  const stamped: StoryProject = {
    ...story,
    renderJob: {
      ...(story.renderJob ?? { state: 'queued' as const, requestedAt: new Date().toISOString() }),
      state: 'rendering',
      startedAt: new Date().toISOString(),
    },
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from(TABLE)
    .update({
      title: stamped.title,
      status: stamped.status,
      platform: stamped.platform,
      aspect_ratio: stamped.aspectRatio,
      data: stamped,
      updated_at: stamped.updated_at,
    })
    .eq('id', stamped.id)
    .eq('data->renderJob->>state', 'queued')
    .select('*');
  if (error) throw new Error(`claimQueuedStory failed: ${error.message}`);
  if (!data || data.length === 0) return null;
  return rowToProject(data[0] as StoryProjectRow);
}
