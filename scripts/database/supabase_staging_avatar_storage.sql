-- =============================================================================
-- CODE TO KNOW (碼上學) — Supabase STAGING Avatar Storage Bucket & Policy SQL
-- Target Project: code-to-know-staging (Ref: jgtmtlrckujfkcyoheqy) ONLY
-- NEVER execute against Production Supabase (Ref: ypibmyfxfhsyfdwxprpi).
-- =============================================================================
-- Security guarantees:
-- 1. Bucket `user-avatars` is PRIVATE (`public = false`) to avoid direct anonymous bucket enumeration.
-- 2. Enforces 2 MB (2097152 bytes) file ceiling & strict image MIME allowlist (PNG/JPEG/WebP).
-- 3. Backend serves immutable sandboxed bytes at `/api/student/avatar/file/:avatarKey`
--    with `X-Content-Type-Options: nosniff` & `Content-Security-Policy: default-src 'none'; sandbox`
--    using server-only `SUPABASE_STORAGE_SERVICE_KEY` (never exposed to frontend).
-- =============================================================================

BEGIN;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'user-avatars',
  'user-avatars',
  false,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 2097152,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS "user_avatars_public_read" ON storage.objects;
DROP POLICY IF EXISTS "user_avatars_anon_access" ON storage.objects;
DROP POLICY IF EXISTS "user_avatars_authenticated_read" ON storage.objects;
DROP POLICY IF EXISTS "user_avatars_authenticated_write" ON storage.objects;

COMMIT;
