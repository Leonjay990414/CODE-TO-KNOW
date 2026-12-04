-- =============================================================================
-- CODE TO KNOW (碼上學) — Supabase STAGING Private Storage Bucket & Policy SQL
-- Target Project: code-to-know-staging (Ref: jgtmtlrckujfkcyoheqy) ONLY
-- NEVER execute against Production Supabase (Ref: ypibmyfxfhsyfdwxprpi).
-- =============================================================================
-- Security guarantees:
-- 1. Bucket `teacher-verification-docs` is strictly PRIVATE (`public = false`).
-- 2. Enforces 5 MB (5242880 bytes) ceiling & strict MIME allowlist (PDF/JPEG/PNG/WebP).
-- 3. Zero anonymous (`anon`) or direct client (`authenticated`) Storage RLS policies:
--    ALL uploads, 120s signed URL generation, and 30-day closed-case purges flow
--    exclusively through the authenticated Express backend (with Magic Bytes + RBAC + AuditLog).
-- =============================================================================

BEGIN;

-- 1. Upsert private bucket with strict size & MIME constraints
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'teacher-verification-docs',
  'teacher-verification-docs',
  false,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

-- 2. Ensure zero permissive public/anon/authenticated policies exist for this private bucket
DROP POLICY IF EXISTS "teacher_docs_public_read" ON storage.objects;
DROP POLICY IF EXISTS "teacher_docs_anon_access" ON storage.objects;
DROP POLICY IF EXISTS "teacher_docs_authenticated_read" ON storage.objects;
DROP POLICY IF EXISTS "teacher_docs_authenticated_write" ON storage.objects;

-- Note: Supabase Storage `storage.objects` has RLS enabled by default.
-- With zero `anon`/`authenticated` policies for bucket_id = 'teacher-verification-docs',
-- direct public/client reads and writes are denied by default (fail-closed),
-- while backend service-role signed operations issue <= 120s short-lived URLs after RBAC + AuditLog.

COMMIT;
