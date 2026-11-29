import "server-only";
import { supabasePublicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/server";

/** Private Supabase Storage bucket for board photos, videos and voice notes. */
export const MEDIA_BUCKET = "board-media";

/** Delete stored files (e.g. when a board or post is deleted). Failures are logged, not thrown. */
export async function removeMedia(allPaths: string[]): Promise<void> {
  // GIFs ("giphy:<id>") aren't stored by us.
  const paths = allPaths.filter((p) => !p.startsWith("giphy:"));
  if (paths.length === 0 || !supabasePublicEnv()) return;
  const { error } = await createAdminClient().storage.from(MEDIA_BUCKET).remove(paths);
  if (error) console.error("Failed to remove media", error.message);
}
