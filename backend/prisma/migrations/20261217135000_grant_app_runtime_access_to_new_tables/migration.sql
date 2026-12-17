-- Grant only the trusted backend runtime role access to newly provisioned Staging tables.
-- No public or authenticated-client policies are added.
REVOKE ALL PRIVILEGES ON TABLE public."VerificationChallenge" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."VerificationChallenge" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."ProfileChangeLog" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."ProfileChangeLog" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."SyncOutboxEvent" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."SyncOutboxEvent" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."SyncInboxReceipt" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."SyncInboxReceipt" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."SyncConflictQueue" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."SyncConflictQueue" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."SyncWatermark" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."SyncWatermark" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."SyncAuditLog" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."SyncAuditLog" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."cookie_consents" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."cookie_consents" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."analytics_events" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."analytics_events" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."analytics_daily_summaries" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."analytics_daily_summaries" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."analytics_retention_logs" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."analytics_retention_logs" TO app_runtime;
REVOKE ALL PRIVILEGES ON TABLE public."user_private_identities" FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public."user_private_identities" TO app_runtime;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='VerificationChallenge' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."VerificationChallenge" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='ProfileChangeLog' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."ProfileChangeLog" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='SyncOutboxEvent' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."SyncOutboxEvent" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='SyncInboxReceipt' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."SyncInboxReceipt" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='SyncConflictQueue' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."SyncConflictQueue" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='SyncWatermark' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."SyncWatermark" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='SyncAuditLog' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."SyncAuditLog" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='cookie_consents' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."cookie_consents" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='analytics_events' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."analytics_events" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='analytics_daily_summaries' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."analytics_daily_summaries" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='analytics_retention_logs' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."analytics_retention_logs" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='user_private_identities' AND policyname='app_runtime_rw') THEN
    EXECUTE 'CREATE POLICY app_runtime_rw ON public."user_private_identities" FOR ALL TO app_runtime USING (true) WITH CHECK (true)';
  END IF;
END $$;
