-- Provision the private learning-resources bucket in Staging.
-- This bucket is intentionally private; API access uses the server-side Staging secret key
-- and signed URLs. No public read/write policies are created.
INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'learning-resources',
  'learning-resources',
  false,
  52428800,
  NULL
)
ON CONFLICT (id) DO NOTHING;
