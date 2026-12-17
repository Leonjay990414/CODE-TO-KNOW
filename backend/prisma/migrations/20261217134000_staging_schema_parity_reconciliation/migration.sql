-- Reconcile Staging with the current Prisma schema using additive, idempotent DDL.
-- Existing user/session/verification records are preserved. All new public tables are RLS-enabled
-- and intentionally have no anon/authenticated policies; the application accesses them server-side.

ALTER TABLE "TeacherApplication"
  ADD COLUMN IF NOT EXISTS "syncVersion" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS "ProfileChangeLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "changedFields" JSONB NOT NULL,
  "verificationId" TEXT,
  "previousSnapshot" JSONB,
  "newSnapshot" JSONB,
  "originEnv" TEXT NOT NULL DEFAULT 'local',
  "ipAddress" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProfileChangeLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SyncOutboxEvent" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "opType" TEXT NOT NULL,
  "baseVersion" INTEGER NOT NULL,
  "newVersion" INTEGER NOT NULL,
  "payloadJson" JSONB NOT NULL,
  "originEnv" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 5,
  "nextRetryAt" TIMESTAMP(3),
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dispatchedAt" TIMESTAMP(3),
  CONSTRAINT "SyncOutboxEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SyncInboxReceipt" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "sourceEnv" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SyncInboxReceipt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SyncConflictQueue" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "sourceEnv" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "localVersion" INTEGER NOT NULL,
  "remoteBaseVersion" INTEGER NOT NULL,
  "remoteNewVersion" INTEGER NOT NULL,
  "localSnapshot" JSONB NOT NULL,
  "remotePayload" JSONB NOT NULL,
  "conflictFields" JSONB NOT NULL,
  "resolution" TEXT NOT NULL DEFAULT 'PENDING',
  "resolvedBy" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SyncConflictQueue_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SyncWatermark" (
  "id" TEXT NOT NULL,
  "peerEnv" TEXT NOT NULL,
  "lastPulledAt" TIMESTAMP(3),
  "lastPushedAt" TIMESTAMP(3),
  "lastPullEventId" TEXT,
  "lastPushEventId" TEXT,
  "lastSyncStatus" TEXT NOT NULL DEFAULT 'IDLE',
  "lastError" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SyncWatermark_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SyncAuditLog" (
  "id" TEXT NOT NULL,
  "direction" TEXT NOT NULL,
  "peerEnv" TEXT NOT NULL,
  "mode" TEXT NOT NULL,
  "eventsExamined" INTEGER NOT NULL DEFAULT 0,
  "eventsApplied" INTEGER NOT NULL DEFAULT 0,
  "duplicatesSkipped" INTEGER NOT NULL DEFAULT 0,
  "conflictsDetected" INTEGER NOT NULL DEFAULT 0,
  "failedCount" INTEGER NOT NULL DEFAULT 0,
  "summaryJson" JSONB NOT NULL,
  "actorUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SyncAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "cookie_consents" (
  "id" TEXT NOT NULL,
  "consentClientId" VARCHAR(64),
  "userId" VARCHAR(64),
  "consentVersion" VARCHAR(32) NOT NULL,
  "essentialAccepted" BOOLEAN NOT NULL DEFAULT true,
  "analyticsAccepted" BOOLEAN NOT NULL DEFAULT false,
  "preferenceAccepted" BOOLEAN NOT NULL DEFAULT false,
  "learningInsightsAccepted" BOOLEAN NOT NULL DEFAULT false,
  "status" VARCHAR(24) NOT NULL DEFAULT 'GRANTED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cookie_consents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "analytics_events" (
  "id" TEXT NOT NULL,
  "eventType" VARCHAR(48) NOT NULL,
  "consentCategory" VARCHAR(32) NOT NULL,
  "featureKey" VARCHAR(96) NOT NULL,
  "pagePath" VARCHAR(160) NOT NULL,
  "outcome" VARCHAR(16) NOT NULL DEFAULT 'SUCCESS',
  "deviceCategory" VARCHAR(16) NOT NULL DEFAULT 'desktop',
  "durationMs" INTEGER,
  "errorCode" VARCHAR(64),
  "anonymousHash" VARCHAR(64),
  "retentionUntil" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "analytics_daily_summaries" (
  "id" TEXT NOT NULL,
  "summaryDate" DATE NOT NULL,
  "eventType" VARCHAR(48) NOT NULL,
  "featureKey" VARCHAR(96) NOT NULL,
  "pagePath" VARCHAR(160) NOT NULL,
  "deviceCategory" VARCHAR(16) NOT NULL,
  "successCount" INTEGER NOT NULL DEFAULT 0,
  "failureCount" INTEGER NOT NULL DEFAULT 0,
  "totalCount" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "analytics_daily_summaries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "analytics_retention_logs" (
  "id" TEXT NOT NULL,
  "deletedEventsCount" INTEGER NOT NULL DEFAULT 0,
  "cutoffDate" TIMESTAMP(3) NOT NULL,
  "executedBy" VARCHAR(64) NOT NULL,
  "note" VARCHAR(255),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "analytics_retention_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "user_private_identities" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "legalName" VARCHAR(80),
  "legalNameVerifiedAt" TIMESTAMP(3),
  "legalNameSource" VARCHAR(48),
  "updatedByUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "user_private_identities_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ProfileChangeLog_userId_createdAt_idx" ON "ProfileChangeLog"("userId", "createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "SyncOutboxEvent_eventId_key" ON "SyncOutboxEvent"("eventId");
CREATE INDEX IF NOT EXISTS "SyncOutboxEvent_status_nextRetryAt_createdAt_idx" ON "SyncOutboxEvent"("status", "nextRetryAt", "createdAt");
CREATE INDEX IF NOT EXISTS "SyncOutboxEvent_entityType_entityId_idx" ON "SyncOutboxEvent"("entityType", "entityId");
CREATE UNIQUE INDEX IF NOT EXISTS "SyncInboxReceipt_eventId_key" ON "SyncInboxReceipt"("eventId");
CREATE INDEX IF NOT EXISTS "SyncInboxReceipt_sourceEnv_appliedAt_idx" ON "SyncInboxReceipt"("sourceEnv", "appliedAt");
CREATE INDEX IF NOT EXISTS "SyncInboxReceipt_entityType_entityId_idx" ON "SyncInboxReceipt"("entityType", "entityId");
CREATE UNIQUE INDEX IF NOT EXISTS "SyncConflictQueue_eventId_key" ON "SyncConflictQueue"("eventId");
CREATE INDEX IF NOT EXISTS "SyncConflictQueue_resolution_createdAt_idx" ON "SyncConflictQueue"("resolution", "createdAt");
CREATE INDEX IF NOT EXISTS "SyncConflictQueue_entityType_entityId_idx" ON "SyncConflictQueue"("entityType", "entityId");
CREATE UNIQUE INDEX IF NOT EXISTS "SyncWatermark_peerEnv_key" ON "SyncWatermark"("peerEnv");
CREATE INDEX IF NOT EXISTS "SyncAuditLog_peerEnv_createdAt_idx" ON "SyncAuditLog"("peerEnv", "createdAt");

CREATE INDEX IF NOT EXISTS "cookie_consents_userId_updatedAt_idx" ON "cookie_consents"("userId", "updatedAt");
CREATE INDEX IF NOT EXISTS "cookie_consents_consentVersion_createdAt_idx" ON "cookie_consents"("consentVersion", "createdAt");
CREATE INDEX IF NOT EXISTS "cookie_consents_status_createdAt_idx" ON "cookie_consents"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_createdAt_idx" ON "analytics_events"("createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_eventType_createdAt_idx" ON "analytics_events"("eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_pagePath_createdAt_idx" ON "analytics_events"("pagePath", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_retentionUntil_idx" ON "analytics_events"("retentionUntil");
CREATE UNIQUE INDEX IF NOT EXISTS "analytics_daily_summaries_summaryDate_eventType_featureKey_page_key"
  ON "analytics_daily_summaries"("summaryDate", "eventType", "featureKey", "pagePath", "deviceCategory");
CREATE INDEX IF NOT EXISTS "analytics_daily_summaries_summaryDate_idx" ON "analytics_daily_summaries"("summaryDate");
CREATE INDEX IF NOT EXISTS "analytics_retention_logs_createdAt_idx" ON "analytics_retention_logs"("createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "user_private_identities_userId_key" ON "user_private_identities"("userId");
CREATE INDEX IF NOT EXISTS "user_private_identities_legalNameVerifiedAt_idx" ON "user_private_identities"("legalNameVerifiedAt");

CREATE INDEX IF NOT EXISTS "EmailVerificationToken_userId_usedAt_idx" ON "EmailVerificationToken"("userId", "usedAt");
CREATE INDEX IF NOT EXISTS "EmailVerificationToken_expiresAt_idx" ON "EmailVerificationToken"("expiresAt");
CREATE INDEX IF NOT EXISTS "PasswordResetToken_userId_usedAt_idx" ON "PasswordResetToken"("userId", "usedAt");
CREATE INDEX IF NOT EXISTS "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");
CREATE INDEX IF NOT EXISTS "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");
CREATE INDEX IF NOT EXISTS "Session_expiresAt_idx" ON "Session"("expiresAt");
CREATE INDEX IF NOT EXISTS "User_deletedAt_idx" ON "User"("deletedAt");
CREATE INDEX IF NOT EXISTS "User_updatedAt_idx" ON "User"("updatedAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProfileChangeLog_userId_fkey') THEN
    ALTER TABLE "ProfileChangeLog" ADD CONSTRAINT "ProfileChangeLog_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_private_identities_userId_fkey') THEN
    ALTER TABLE "user_private_identities" ADD CONSTRAINT "user_private_identities_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "ProfileChangeLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SyncOutboxEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SyncInboxReceipt" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SyncConflictQueue" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SyncWatermark" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SyncAuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cookie_consents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "analytics_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "analytics_daily_summaries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "analytics_retention_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_private_identities" ENABLE ROW LEVEL SECURITY;
