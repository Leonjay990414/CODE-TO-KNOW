-- Migration #7: CTK-ADMIN-01 管理總覽、系統警示、資安事件監控與平台設定
-- Strictly additive migration (safe for Staging; NEVER run on Production)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SystemAlertStatus') THEN
    CREATE TYPE "SystemAlertStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'RESOLVED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'SystemAlertSeverity') THEN
    CREATE TYPE "SystemAlertSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "SystemAlert" (
  "id" TEXT NOT NULL,
  "alertKey" TEXT,
  "category" TEXT NOT NULL,
  "severity" "SystemAlertSeverity" NOT NULL DEFAULT 'WARNING',
  "status" "SystemAlertStatus" NOT NULL DEFAULT 'OPEN',
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "detailsJson" JSONB,
  "acknowledgedById" TEXT,
  "acknowledgedAt" TIMESTAMP(3),
  "resolvedById" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "resolutionNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "SystemAlert_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SystemAlert_alertKey_key" ON "SystemAlert"("alertKey");
CREATE INDEX IF NOT EXISTS "SystemAlert_status_createdAt_idx" ON "SystemAlert"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "SystemAlert_category_status_idx" ON "SystemAlert"("category", "status");
CREATE INDEX IF NOT EXISTS "SystemAlert_severity_createdAt_idx" ON "SystemAlert"("severity", "createdAt");

CREATE TABLE IF NOT EXISTS "SecurityEvent" (
  "id" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "severity" TEXT NOT NULL DEFAULT 'INFO',
  "userId" TEXT,
  "actorEmailMasked" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "requestPath" TEXT,
  "requestMethod" TEXT,
  "requestId" TEXT,
  "detailsJson" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SecurityEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SecurityEvent_eventType_createdAt_idx" ON "SecurityEvent"("eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "SecurityEvent_userId_createdAt_idx" ON "SecurityEvent"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "SecurityEvent_severity_createdAt_idx" ON "SecurityEvent"("severity", "createdAt");

CREATE TABLE IF NOT EXISTS "SystemSetting" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "valueJson" JSONB NOT NULL,
  "description" TEXT,
  "isPublic" BOOLEAN NOT NULL DEFAULT false,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SystemSetting_key_key" ON "SystemSetting"("key");
CREATE INDEX IF NOT EXISTS "SystemSetting_category_idx" ON "SystemSetting"("category");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SystemAlert_acknowledgedById_fkey') THEN
    ALTER TABLE "SystemAlert"
      ADD CONSTRAINT "SystemAlert_acknowledgedById_fkey"
      FOREIGN KEY ("acknowledgedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SystemAlert_resolvedById_fkey') THEN
    ALTER TABLE "SystemAlert"
      ADD CONSTRAINT "SystemAlert_resolvedById_fkey"
      FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SecurityEvent_userId_fkey') THEN
    ALTER TABLE "SecurityEvent"
      ADD CONSTRAINT "SecurityEvent_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SystemSetting_updatedById_fkey') THEN
    ALTER TABLE "SystemSetting"
      ADD CONSTRAINT "SystemSetting_updatedById_fkey"
      FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Re-sync RLS & Append-Only immutability across Staging
DO $$
BEGIN
  IF to_regprocedure('public.apply_ctk_staging_rls_policies()') IS NOT NULL THEN
    PERFORM public.apply_ctk_staging_rls_policies();
  END IF;
END $$;
