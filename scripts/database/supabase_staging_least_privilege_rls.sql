-- =============================================================================
-- CODE TO KNOW — Independent Supabase Staging Least-Privilege & RLS Hardening SQL
-- =============================================================================
-- SECURITY DESIGN (Audited under STAGING-CLOUD-READINESS-AND-SECURITY-AUDIT):
--   1. ZERO BYPASSRLS: `app_runtime` is created with `NOBYPASSRLS`, eliminating
--      both superuser creation failures on Hosted Supabase and blanket RLS bypass risk.
--   2. PostgREST Defense-in-Depth: Revokes ALL privileges on `public` tables from
--      `PUBLIC`, `anon`, and `authenticated`, AND enables RLS on all public business tables
--      (currently 81 models across 16 migrations) with ZERO policies for `anon`/`authenticated`.
--   3. Scoped RLS Policies: Explicitly grants RLS policies ONLY `TO app_runtime`.
--   4. Double Append-Only Enforcement (`AuditLog`, `EmailDeliveryLog`, `TeacherApplicationReviewLog`,
--      `ResourceAccessLog`, `SecurityEvent`, `ProfileChangeLog`, `SyncAuditLog`, `QuestionRevision`,
--      `HtmlMaterialRevision`, `DeploymentLog`, `analytics_retention_logs`):
--      - Layer 1 (Table ACL): REVOKE UPDATE, DELETE, TRUNCATE FROM app_runtime.
--      - Layer 2 (RLS Policy): ONLY `FOR SELECT` and `FOR INSERT` policies exist on
--        append-only audit tables (ZERO UPDATE/DELETE policies).
--   5. Migration Ownership & Isolation: Transfers ownership of public business tables,
--      sequences, and custom Enums to `migration_admin`, configures
--      `ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin`, and blocks `app_runtime`
--      from `_prisma_migrations`.
--
-- EXECUTION INSTRUCTIONS:
--   - Verify you are in the **code-to-know-staging** Supabase SQL Editor (NEVER prod!).
--   - First-time bootstrap: Replace `<STRONG_MIGRATION_PASSWORD>` and `<STRONG_RUNTIME_PASSWORD>`
--     locally in the SQL Editor before running (NEVER commit passwords to Git).
--   - Post-migration RLS re-sync (when `migration_admin` & `app_runtime` ALREADY exist and
--     Render Staging API is live): Set BOTH variables to `'<KEEP_EXISTING>'` so existing live
--     role passwords are NOT rotated, while ownership, revocations & RLS policies are synced!
--   - Run AFTER `npx prisma migrate deploy` has created all public tables.
-- =============================================================================

BEGIN;

-- 1. Create or update least-privilege roles compatible with Hosted Supabase non-SUPERUSER `postgres`
--    PostgreSQL 16/17 rule: Non-superuser roles with CREATEROLE cannot pass `NOSUPERUSER` in
--    `ALTER ROLE` (triggers 42501 even when target role already has rolsuper = false).
--    Omitting `NOSUPERUSER` preserves `rolsuper = false` (non-superusers cannot grant SUPERUSER),
--    and explicit post-assertions below enforce strict least-privilege invariants.
--    Guard: Abort immediately if placeholder strings were not replaced in SQL Editor.
DO $$
DECLARE
  v_mig_pw TEXT := '<STRONG_MIGRATION_PASSWORD>';
  v_rt_pw  TEXT := '<STRONG_RUNTIME_PASSWORD>';
  v_caller_bypassrls BOOLEAN;
  v_bypass_clause TEXT;
  v_bad_role RECORD;
BEGIN
  IF v_mig_pw = '' OR v_mig_pw LIKE '<STRONG_%' OR v_rt_pw = '' OR v_rt_pw LIKE '<STRONG_%' THEN
    RAISE EXCEPTION 'Please replace <STRONG_MIGRATION_PASSWORD> and <STRONG_RUNTIME_PASSWORD> with strong passwords (or <KEEP_EXISTING> for post-migration RLS re-sync) before executing.';
  END IF;

  SELECT rolbypassrls INTO v_caller_bypassrls
  FROM pg_roles
  WHERE rolname = current_user;

  v_bypass_clause := CASE WHEN COALESCE(v_caller_bypassrls, false) THEN ' NOBYPASSRLS' ELSE '' END;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'migration_admin') THEN
    IF v_mig_pw = '<KEEP_EXISTING>' THEN
      RAISE EXCEPTION 'Role migration_admin does not exist yet; provide a real strong password instead of <KEEP_EXISTING>.';
    END IF;
    EXECUTE format(
      'CREATE ROLE migration_admin WITH LOGIN PASSWORD %L NOCREATEDB NOCREATEROLE' || v_bypass_clause,
      v_mig_pw
    );
  ELSIF v_mig_pw <> '<KEEP_EXISTING>' THEN
    EXECUTE format(
      'ALTER ROLE migration_admin WITH LOGIN PASSWORD %L NOCREATEDB NOCREATEROLE' || v_bypass_clause,
      v_mig_pw
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    IF v_rt_pw = '<KEEP_EXISTING>' THEN
      RAISE EXCEPTION 'Role app_runtime does not exist yet; provide a real strong password instead of <KEEP_EXISTING>.';
    END IF;
    EXECUTE format(
      'CREATE ROLE app_runtime WITH LOGIN PASSWORD %L NOCREATEDB NOCREATEROLE' || v_bypass_clause,
      v_rt_pw
    );
  ELSIF v_rt_pw <> '<KEEP_EXISTING>' THEN
    EXECUTE format(
      'ALTER ROLE app_runtime WITH LOGIN PASSWORD %L NOCREATEDB NOCREATEROLE' || v_bypass_clause,
      v_rt_pw
    );
  END IF;

  -- Enforce strict least-privilege invariants (must NEVER have SUPERUSER, CREATEDB, CREATEROLE, or BYPASSRLS)
  FOR v_bad_role IN
    SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolcanlogin, rolbypassrls
    FROM pg_roles
    WHERE rolname IN ('migration_admin', 'app_runtime')
      AND (rolsuper OR rolcreatedb OR rolcreaterole OR NOT rolcanlogin OR rolbypassrls)
  LOOP
    RAISE EXCEPTION
      'Least-privilege assertion failed for role % (super=%, createdb=%, createrole=%, login=%, bypassrls=%)',
      v_bad_role.rolname, v_bad_role.rolsuper, v_bad_role.rolcreatedb,
      v_bad_role.rolcreaterole, v_bad_role.rolcanlogin, v_bad_role.rolbypassrls;
  END LOOP;

  -- Allow executing admin role (e.g. Hosted Supabase `postgres`) to transfer object ownership cleanly
  IF current_user <> 'migration_admin' THEN
    EXECUTE format('GRANT migration_admin TO %I', current_user);
  END IF;
END $$;

-- 2. Schema privileges
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO migration_admin;
GRANT USAGE ON SCHEMA public TO app_runtime;

-- 3. Transfer ownership of all public tables, sequences, and custom enums to migration_admin
DO $$
DECLARE
  r RECORD;
  v_is_append_only BOOLEAN;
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
  REVOKE ALL ON SEQUENCES FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin IN SCHEMA public REVOKE ALL ON TABLES FROM anon';
    EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated';
    EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated';
  END IF;
END $$;

ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO app_runtime;

-- 6. AuditLog & Append-Only Audit Tables Table ACL: strict Append-Only (INSERT + SELECT only)
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."AuditLog" FROM app_runtime;
DO $$
BEGIN
  IF to_regclass('public."EmailDeliveryLog"') IS NOT NULL THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."EmailDeliveryLog" FROM app_runtime;
  END IF;
  IF to_regclass('public."TeacherApplicationReviewLog"') IS NOT NULL THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."TeacherApplicationReviewLog" FROM app_runtime;
  END IF;
  IF to_regclass('public."ResourceAccessLog"') IS NOT NULL THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."ResourceAccessLog" FROM app_runtime;
  END IF;
  IF to_regclass('public."SecurityEvent"') IS NOT NULL THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."SecurityEvent" FROM app_runtime;
  END IF;
  IF to_regclass('public."ProfileChangeLog"') IS NOT NULL THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."ProfileChangeLog" FROM app_runtime;
  END IF;
  IF to_regclass('public."SyncAuditLog"') IS NOT NULL THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."SyncAuditLog" FROM app_runtime;
  END IF;
  IF to_regclass('public."QuestionRevision"') IS NOT NULL THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."QuestionRevision" FROM app_runtime;
  END IF;
  IF to_regclass('public."HtmlMaterialRevision"') IS NOT NULL THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."HtmlMaterialRevision" FROM app_runtime;
  END IF;
  IF to_regclass('public."DeploymentLog"') IS NOT NULL THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."DeploymentLog" FROM app_runtime;
  END IF;
  IF to_regclass('public.analytics_retention_logs') IS NOT NULL THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.analytics_retention_logs FROM app_runtime;
  END IF;
END $$;

-- 7. Reusable idempotent RLS & isolation synchronization function for future migrations
--    Run `SELECT public.apply_ctk_staging_rls_policies();` after any new table is created.
CREATE OR REPLACE FUNCTION public.apply_ctk_staging_rls_policies()
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  r RECORD;
  v_is_append_only BOOLEAN;
BEGIN
  -- Isolate _prisma_migrations completely from app_runtime
  IF to_regclass('public._prisma_migrations') IS NOT NULL THEN
    REVOKE ALL PRIVILEGES ON TABLE public."_prisma_migrations" FROM PUBLIC, app_runtime;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      REVOKE ALL PRIVILEGES ON TABLE public."_prisma_migrations" FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      REVOKE ALL PRIVILEGES ON TABLE public."_prisma_migrations" FROM authenticated;
    END IF;
    EXECUTE 'ALTER TABLE public."_prisma_migrations" ENABLE ROW LEVEL SECURITY';
  END IF;

  -- Enforce RLS & scoped policies on all public business tables
  -- Note: Per-user / per-classroom tenant isolation is strictly enforced at the Express
  -- application layer via DB-backed HttpOnly Session (`req.user.id`), RBAC (`requireRoles`),
  -- and ownership checks (`assertResourceOwnership`, `rejectForgedOwnerFields`), while
  -- PostgreSQL RLS + Table ACL enforce zero PostgREST access (anon/authenticated) and
  -- AuditLog double Append-Only immutability without BYPASSRLS.
  FOR r IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename <> '_prisma_migrations'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC', r.tablename);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM anon', r.tablename);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM authenticated', r.tablename);
    END IF;

    v_is_append_only := false;
    IF r.tablename IN ('AuditLog', 'EmailDeliveryLog', 'TeacherApplicationReviewLog', 'ResourceAccessLog', 'SecurityEvent', 'ProfileChangeLog', 'SyncAuditLog') THEN
      v_is_append_only := true;
    ELSIF r.tablename IN ('QuestionRevision', 'HtmlMaterialRevision', 'DeploymentLog', 'analytics_retention_logs') THEN
      v_is_append_only := true;
    END IF;

    IF v_is_append_only THEN
      EXECUTE format('REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.%I FROM app_runtime', r.tablename);
      EXECUTE format('DROP POLICY IF EXISTS "app_runtime_rw" ON public.%I', r.tablename);
      EXECUTE format('DROP POLICY IF EXISTS "app_runtime_audit_select" ON public.%I', r.tablename);
      EXECUTE format('DROP POLICY IF EXISTS "app_runtime_audit_insert" ON public.%I', r.tablename);
      EXECUTE format('DROP POLICY IF EXISTS "app_runtime_append_select" ON public.%I', r.tablename);
      EXECUTE format('DROP POLICY IF EXISTS "app_runtime_append_insert" ON public.%I', r.tablename);
      EXECUTE format('CREATE POLICY "app_runtime_append_select" ON public.%I FOR SELECT TO app_runtime USING (true)', r.tablename);
      EXECUTE format('CREATE POLICY "app_runtime_append_insert" ON public.%I FOR INSERT TO app_runtime WITH CHECK (true)', r.tablename);
    ELSE
      EXECUTE format('DROP POLICY IF EXISTS "app_runtime_rw" ON public.%I', r.tablename);
      EXECUTE format(
        'CREATE POLICY "app_runtime_rw" ON public.%I FOR ALL TO app_runtime USING (true) WITH CHECK (true)',
        r.tablename
      );
    END IF;
  END LOOP;
END;
$$;

ALTER FUNCTION public.apply_ctk_staging_rls_policies() OWNER TO migration_admin;
REVOKE ALL ON FUNCTION public.apply_ctk_staging_rls_policies() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.apply_ctk_staging_rls_policies() TO migration_admin;

-- 8. Apply RLS policies immediately to all existing tables
SELECT public.apply_ctk_staging_rls_policies();

COMMIT;
