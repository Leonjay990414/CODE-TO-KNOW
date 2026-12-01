-- =============================================================================
-- CODE TO KNOW — Independent Supabase Staging Least-Privilege & RLS Hardening SQL
-- =============================================================================
-- SECURITY DESIGN (Audited under STAGING-CLOUD-READINESS-AND-SECURITY-AUDIT):
--   1. ZERO BYPASSRLS: `app_runtime` is created with `NOBYPASSRLS`, eliminating
--      both superuser creation failures on Hosted Supabase and blanket RLS bypass risk.
--   2. PostgREST Defense-in-Depth: Revokes ALL privileges on `public` tables from
--      `PUBLIC`, `anon`, and `authenticated`, AND enables RLS on all 37 business tables
--      with ZERO policies for `anon`/`authenticated`.
--   3. Scoped RLS Policies: Explicitly grants RLS policies ONLY `TO app_runtime`.
--   4. AuditLog Double Append-Only Enforcement:
--      - Layer 1 (Table ACL): REVOKE UPDATE, DELETE, TRUNCATE FROM app_runtime.
--      - Layer 2 (RLS Policy): ONLY `FOR SELECT` and `FOR INSERT` policies exist on
--        "AuditLog" (ZERO UPDATE/DELETE policies).
--   5. Migration Ownership & Isolation: Transfers ownership of public business tables,
--      sequences, and custom Enum (`AnnouncementStatus`) to `migration_admin`, configures
--      `ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin`, and blocks `app_runtime`
--      from `_prisma_migrations`.
--
-- EXECUTION INSTRUCTIONS:
--   - Verify you are in the **code-to-know-staging** Supabase SQL Editor (NEVER prod!).
--   - Replace `<STRONG_MIGRATION_PASSWORD>` and `<STRONG_RUNTIME_PASSWORD>` locally
--     in the SQL Editor before running (NEVER commit passwords to Git).
--   - Run AFTER `npx prisma migrate deploy` has created all 37 tables.
-- =============================================================================

BEGIN;

-- 1. Create least-privilege roles (both NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'migration_admin') THEN
    CREATE ROLE migration_admin
      WITH LOGIN PASSWORD '<STRONG_MIGRATION_PASSWORD>'
      NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime
      WITH LOGIN PASSWORD '<STRONG_RUNTIME_PASSWORD>'
      NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END $$;

-- Allow postgres (Supabase admin role) to grant/transfer ownership cleanly
GRANT migration_admin TO postgres;

-- 2. Schema privileges
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO migration_admin;
GRANT USAGE ON SCHEMA public TO app_runtime;

-- 3. Transfer ownership of all public tables, sequences, and custom enums to migration_admin
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I OWNER TO migration_admin', r.tablename);
  END LOOP;

  FOR r IN
    SELECT sequencename FROM pg_sequences WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER SEQUENCE public.%I OWNER TO migration_admin', r.sequencename);
  END LOOP;

  FOR r IN
    SELECT t.typname
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typtype = 'e'
  LOOP
    EXECUTE format('ALTER TYPE public.%I OWNER TO migration_admin', r.typname);
  END LOOP;
END $$;

-- 4. Defense-in-depth: Revoke all public table/sequence access from PUBLIC, anon, authenticated
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon;
    REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
  END IF;
END $$;

-- 5. Least-privilege DML grants for app_runtime (Sequences strictly USAGE, SELECT — NO UPDATE)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_runtime;

-- Default privileges for future objects created by migration_admin
ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO app_runtime;

-- 6. AuditLog Table ACL: strict Append-Only (INSERT + SELECT only)
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."AuditLog" FROM app_runtime;

-- 7. Isolate _prisma_migrations completely from app_runtime
DO $$
BEGIN
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    REVOKE ALL PRIVILEGES ON TABLE public."_prisma_migrations" FROM app_runtime;
    EXECUTE 'ALTER TABLE public."_prisma_migrations" ENABLE ROW LEVEL SECURITY';
  END IF;
END $$;

-- 8. Enable RLS on all 37 business tables & attach explicit role-scoped policies TO app_runtime
--    - Standard business tables (36): FOR ALL TO app_runtime
--    - AuditLog (1): FOR SELECT + FOR INSERT ONLY TO app_runtime (NO UPDATE/DELETE policy)
--    - anon / authenticated: ZERO policies (DEFAULT DENY ALL)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> '_prisma_migrations'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);

    IF r.tablename = 'AuditLog' THEN
      EXECUTE 'DROP POLICY IF EXISTS "app_runtime_rw" ON public."AuditLog"';
      EXECUTE 'DROP POLICY IF EXISTS "app_runtime_audit_select" ON public."AuditLog"';
      EXECUTE 'DROP POLICY IF EXISTS "app_runtime_audit_insert" ON public."AuditLog"';
      EXECUTE 'CREATE POLICY "app_runtime_audit_select" ON public."AuditLog" FOR SELECT TO app_runtime USING (true)';
      EXECUTE 'CREATE POLICY "app_runtime_audit_insert" ON public."AuditLog" FOR INSERT TO app_runtime WITH CHECK (true)';
    ELSE
      EXECUTE format('DROP POLICY IF EXISTS "app_runtime_rw" ON public.%I', r.tablename);
      EXECUTE format(
        'CREATE POLICY "app_runtime_rw" ON public.%I FOR ALL TO app_runtime USING (true) WITH CHECK (true)',
        r.tablename
      );
    END IF;
  END LOOP;
END $$;

COMMIT;
