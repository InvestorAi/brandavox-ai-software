// Story project persistence
// Location: src/lib/story/store.ts
//
// Two backends, chosen by configuration — never mixed:
//
// 1. Supabase (when the account backend is configured): projects live in
//    the `story_projects` table. Since the 2026-12-13 security
//    lock-down the table is server-only at the database (direct REST
//    access by signed-in users is refused — it allowed render-job /
//    watermark / rendered-file tampering), so every query here runs
//    through the service client and is scoped in code to the
//    organisation resolved from the caller's session or API key.
//    This is the only production backend.
//
// 2. Local JSON file (storyDb.json beside this module): LOCAL
//    DEVELOPMENT ONLY. It exists so the studio can be developed and
//    demoed on a laptop with no backend. The story routes refuse to
//    serve it in production (see src/lib/story/access.ts).

import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import type { StoryProject } from './types';

/** Local mode organisation, matching the base's mock organisation id. */
export const LOCAL_ORG_ID = 'mock-org-123';

// ---------------------------------------------------------------------
// Supabase backend
// ---------------------------------------------------------------------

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
  // The jsonb payload is the source of truth for the full project; the
  // promoted columns win for identity fields so the two can never drift.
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

async function listStoriesSupabase(organizationId: string, supabase: any = null): Promise<StoryProject[]> {
  supabase = supabase ?? createServiceClient();
  const { data, error } = await supabase
    .from('story_projects')
    .select('*')
    .eq('organization_id', organizationId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error('Could not list story projects');
  return (data as StoryProjectRow[]).map(rowToProject);
}

async function getStorySupabase(id: string, organizationId: string, supabase: any = null): Promise<StoryProject | null> {
  supabase = supabase ?? createServiceClient();
  const { data, error } = await supabase
    .from('story_projects')
    .select('*')
    .eq('id', id)
    .eq('organization_id', organizationId)
    .maybeSingle();
  if (error) throw new Error('Could not load the story project');
  return data ? rowToProject(data as StoryProjectRow) : null;
}

async function saveStorySupabase(story: StoryProject, supabase: any = null): Promise<StoryProject> {
  supabase = supabase ?? createServiceClient();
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

  const existing = await getStorySupabase(stamped.id, stamped.organization_id, supabase);
  if (existing) {
    const { error } = await supabase
      .from('story_projects')
      .update(row)
      .eq('id', stamped.id)
      .eq('organization_id', stamped.organization_id);
    if (error) throw new Error('Could not save the story project');
  } else {
    const { error } = await supabase.from('story_projects').insert(row);
    if (error) throw new Error('Could not save the story project');
  }
  return stamped;
}

// ---------------------------------------------------------------------
// Local development file backend
// ---------------------------------------------------------------------

const DB_PATH = path.join(process.cwd(), 'src/lib/story/storyDb.json');

interface StoryDbPayload {
  stories: StoryProject[];
}

const emptyDb = (): StoryDbPayload => ({ stories: [] });

function readStoryDb(): StoryDbPayload {
  try {
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(emptyDb(), null, 2), 'utf-8');
      return emptyDb();
    }
    const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8')) as StoryDbPayload;
    if (!parsed || !Array.isArray(parsed.stories)) return emptyDb();
    return parsed;
  } catch (err) {
    console.error('Error reading story DB file:', err);
    return emptyDb();
  }
}

function writeStoryDb(data: StoryDbPayload): void {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing story DB file:', err);
  }
}

// ---------------------------------------------------------------------
// Public store API (all callers go through here)
// ---------------------------------------------------------------------

export async function listStories(organizationId: string): Promise<StoryProject[]> {
  if (isSupabaseConfigured()) {
    return listStoriesSupabase(organizationId);
  }
  return readStoryDb()
    .stories.filter((s) => s.organization_id === organizationId)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function getStory(id: string, organizationId: string): Promise<StoryProject | null> {
  if (isSupabaseConfigured()) {
    return getStorySupabase(id, organizationId);
  }
  const story = readStoryDb().stories.find((s) => s.id === id);
  // Ownership applies to the local store too: a story is only visible
  // to the organisation that owns it.
  if (!story || story.organization_id !== organizationId) return null;
  return story;
}

export async function saveStory(story: StoryProject): Promise<StoryProject> {
  if (isSupabaseConfigured()) {
    return saveStorySupabase(story);
  }
  const db = readStoryDb();
  const idx = db.stories.findIndex((s) => s.id === story.id);
  const stamped = { ...story, updated_at: new Date().toISOString() };
  if (idx >= 0) {
    // Never let a save move a story to a different organisation.
    if (db.stories[idx].organization_id !== story.organization_id) {
      throw new Error('Could not save the story project');
    }
    db.stories[idx] = stamped;
  } else {
    db.stories.push(stamped);
  }
  writeStoryDb(db);
  return stamped;
}

// ---------------------------------------------------------------------
// Service-role variants for the public developer API (/api/v1).
// API-key callers have no browser session, so the cookie client and
// its row-level security cannot serve them. The key's organisation id
// is resolved server-side from the hashed key, and every query below
// is still scoped to that organisation — a key can only ever reach
// its own workspace's stories.
// ---------------------------------------------------------------------

export async function listStoriesForApi(organizationId: string): Promise<StoryProject[]> {
  if (isSupabaseConfigured()) {
    return listStoriesSupabase(organizationId, createServiceClient());
  }
  return listStories(organizationId);
}

export async function getStoryForApi(id: string, organizationId: string): Promise<StoryProject | null> {
  if (isSupabaseConfigured()) {
    return getStorySupabase(id, organizationId, createServiceClient());
  }
  return getStory(id, organizationId);
}

export async function saveStoryForApi(story: StoryProject): Promise<StoryProject> {
  if (isSupabaseConfigured()) {
    return saveStorySupabase(story, createServiceClient());
  }
  return saveStory(story);
}

export function newStoryId(): string {
  // Unguessable ids: ownership checks are the real barrier, but ids
  // must not be a predictable timestamp sequence either.
  return `story-${randomUUID()}`;
}
