-- Private Supabase Storage bucket for board photos, videos and voice notes.
-- Files are only reached through short-lived signed URLs created by the server
-- (docs/brief.md → Security: signed, time-limited URLs for media). No public access.
-- Skipped where Supabase Storage doesn't exist (the plain-Postgres test database).
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'board-media',
      'board-media',
      false,
      52428800, -- 50 MB: the largest allowed item (video or voice; photos are smaller)
      ARRAY[
        'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
        'video/mp4', 'video/quicktime', 'video/webm',
        'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/x-m4a', 'audio/aac'
      ]
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;
END;
$$;
