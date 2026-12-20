-- Additive migration: Unified Authentication (Google OAuth 2.0 / OIDC external identities + nullable local passwordHash)
-- Safety guarantees:
-- 1. Never drops tables, columns, or existing member records.
-- 2. Existing User.passwordHash values remain completely untouched.
-- 3. Guarded Supabase app_runtime role grants & RLS policies support both Local PostgreSQL and Supabase Staging.

ALTER TABLE public."User"
  ALTER COLUMN "passwordHash" DROP NOT NULL;

CREATE TABLE IF NOT EXISTS public."user_identities" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "provider" VARCHAR(32) NOT NULL,
  "providerSubject" VARCHAR(255) NOT NULL,
  "providerEmail" VARCHAR(320),
  "providerEmailVerified" BOOLEAN NOT NULL DEFAULT false,
  "displayName" VARCHAR(120),
  "avatarUrl" TEXT,
  "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastLoginAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "user_identities_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "user_identities_provider_providerSubject_key"
  ON public."user_identities"("provider", "providerSubject");

CREATE UNIQUE INDEX IF NOT EXISTS "user_identities_userId_provider_key"
  ON public."user_identities"("userId", "provider");

CREATE INDEX IF NOT EXISTS "user_identities_userId_idx"
  ON public."user_identities"("userId");

CREATE INDEX IF NOT EXISTS "user_identities_providerEmail_idx"
  ON public."user_identities"("providerEmail");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'user_identities'
      AND c.conname = 'user_identities_userId_fkey'
  ) THEN
    ALTER TABLE public."user_identities"
      ADD CONSTRAINT "user_identities_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES public."User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

-- Supabase Staging least-privilege runtime role & RLS compatibility
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."user_identities" TO app_runtime';
    EXECUTE 'ALTER TABLE public."user_identities" ENABLE ROW LEVEL SECURITY';
    EXECUTE 'DROP POLICY IF EXISTS app_runtime_rw ON public."user_identities"';
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."user_identities" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public."user_identities" FROM anon';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public."user_identities" FROM authenticated';
  END IF;
END
$$;
