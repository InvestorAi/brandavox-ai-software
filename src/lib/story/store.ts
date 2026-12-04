// Story project persistence
// Location: src/lib/story/store.ts
//
// Phase 1 storage, stated plainly: story projects persist to a JSON file
// store (storyDb.json beside this module), following the same pattern the
// base uses for its local mode (src/lib/utils/mockDb.ts). A Supabase
// migration for a `story_projects` table ships with this phase
// (supabase/migrations/20261204000000_story_studio.sql) — before any
// multi-user deployment, run that migration and swap this module's
// backend; every caller goes through these functions, so the swap is
// contained to this one file.

import fs from 'fs';
import path from 'path';
import type { StoryProject } from './types';

const DB_PATH = path.join(process.cwd(), 'src/lib/story/storyDb.json');

interface StoryDbPayload {
  stories: StoryProject[];
}

const emptyDb = (): StoryDbPayload => ({ stories: [] });

export function readStoryDb(): StoryDbPayload {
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

export function writeStoryDb(data: StoryDbPayload): void {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing story DB file:', err);
  }
}

export function listStories(organizationId: string): StoryProject[] {
  return readStoryDb()
    .stories.filter((s) => s.organization_id === organizationId)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export function getStory(id: string): StoryProject | null {
  return readStoryDb().stories.find((s) => s.id === id) ?? null;
}

export function saveStory(story: StoryProject): StoryProject {
  const db = readStoryDb();
  const idx = db.stories.findIndex((s) => s.id === story.id);
  const stamped = { ...story, updated_at: new Date().toISOString() };
  if (idx >= 0) db.stories[idx] = stamped;
  else db.stories.push(stamped);
  writeStoryDb(db);
  return stamped;
}

export function newStoryId(): string {
  return `story-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Local mode organisation, matching the base's mock organisation id. */
export const LOCAL_ORG_ID = 'mock-org-123';
