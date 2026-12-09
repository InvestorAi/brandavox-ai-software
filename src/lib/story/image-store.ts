// Durable image storage for storyboard + render assets
// Location: src/lib/story/image-store.ts
//
// Generated and stock scene images are stored in Supabase Storage
// (service role, server-side only) rather than hot-linked, so a
// storyboard never breaks when an upstream source changes or vanishes.

import { createServiceClient } from '@/lib/supabase/service';

export const STORY_IMAGES_BUCKET = 'story-images';
export const RENDERS_BUCKET = 'renders';

const ensured = new Set<string>();

/** Create the bucket (public read) if it does not exist yet. */
export async function ensureBucket(bucket: string, isPublic: boolean): Promise<void> {
  if (ensured.has(bucket)) return;
  const supabase = createServiceClient();
  const { data } = await supabase.storage.getBucket(bucket);
  if (!data) {
    const { error } = await supabase.storage.createBucket(bucket, { public: isPublic });
    if (error && !/already exists/i.test(error.message)) {
      throw new Error(`Could not prepare storage bucket ${bucket}: ${error.message}`);
    }
  }
  ensured.add(bucket);
}

/** Upload image bytes and return the durable public URL. */
export async function storeImage(
  bucket: string,
  objectPath: string,
  bytes: Buffer,
  contentType: string
): Promise<string> {
  await ensureBucket(bucket, true);
  const supabase = createServiceClient();
  const { error } = await supabase.storage
    .from(bucket)
    .upload(objectPath, bytes, { contentType, upsert: true });
  if (error) throw new Error(`Could not store image: ${error.message}`);
  const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
  return data.publicUrl;
}
