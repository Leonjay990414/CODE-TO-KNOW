-- =============================================================================
-- CODE TO KNOW (碼上學) — Supabase STAGING Learning Resources Bucket & Policy SQL
-- Target Project: code-to-know-staging (Ref: jgtmtlrckujfkcyoheqy) ONLY
-- NEVER execute against Production Supabase (Ref: ypibmyfxfhsyfdwxprpi).
-- =============================================================================
-- Security guarantees:
-- 1. Bucket `learning-resources` is strictly PRIVATE (`public = false`).
-- 2. Enforces 100 MB (104857600 bytes) ceiling & explicit MIME allowlist for
--    PDF handouts/banks, transcoded web MP3 audio, starter ZIP/7z kits, & HTML refs.
-- 3. Zero anonymous (`anon`) or direct client (`authenticated`) Storage RLS policies:
--    ALL signed downloads and media streaming flow exclusively through the
--    authenticated Express backend (`requireAuth` + `ResourceAccessLog`).
-- =============================================================================

BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'learning-resources',
  'learning-resources',
  false,
  104857600,
  ARRAY[
    'application/pdf',
    'audio/mpeg',
    'audio/mp4',
    'audio/wav',
    'application/zip',
    'application/x-7z-compressed',
    'application/octet-stream',
    'text/html',
    'text/css',
    'application/javascript',
    'text/plain',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 104857600,
  allowed_mime_types = ARRAY[
    'application/pdf',
    'audio/mpeg',
    'audio/mp4',
    'audio/wav',
    'application/zip',
    'application/x-7z-compressed',
    'application/octet-stream',
    'text/html',
    'text/css',
    'application/javascript',
    'text/plain',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp'
  ];

DROP POLICY IF EXISTS "learning_resources_public_read" ON storage.objects;
DROP POLICY IF EXISTS "learning_resources_anon_access" ON storage.objects;
DROP POLICY IF EXISTS "learning_resources_authenticated_read" ON storage.objects;
DROP POLICY IF EXISTS "learning_resources_authenticated_write" ON storage.objects;

COMMIT;
