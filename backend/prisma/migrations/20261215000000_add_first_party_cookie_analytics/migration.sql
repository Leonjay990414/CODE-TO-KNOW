-- CreateTable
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

-- CreateTable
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

-- CreateTable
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

-- CreateTable
CREATE TABLE IF NOT EXISTS "analytics_retention_logs" (
    "id" TEXT NOT NULL,
    "deletedEventsCount" INTEGER NOT NULL DEFAULT 0,
    "cutoffDate" TIMESTAMP(3) NOT NULL,
    "executedBy" VARCHAR(64) NOT NULL,
    "note" VARCHAR(255),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_retention_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "cookie_consents_userId_updatedAt_idx" ON "cookie_consents"("userId", "updatedAt");
CREATE INDEX IF NOT EXISTS "cookie_consents_consentVersion_createdAt_idx" ON "cookie_consents"("consentVersion", "createdAt");
CREATE INDEX IF NOT EXISTS "cookie_consents_status_createdAt_idx" ON "cookie_consents"("status", "createdAt");

CREATE INDEX IF NOT EXISTS "analytics_events_createdAt_idx" ON "analytics_events"("createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_eventType_createdAt_idx" ON "analytics_events"("eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_pagePath_createdAt_idx" ON "analytics_events"("pagePath", "createdAt");
CREATE INDEX IF NOT EXISTS "analytics_events_retentionUntil_idx" ON "analytics_events"("retentionUntil");

CREATE UNIQUE INDEX IF NOT EXISTS "analytics_daily_summaries_summaryDate_eventType_featureKey_page_key" ON "analytics_daily_summaries"("summaryDate", "eventType", "featureKey", "pagePath", "deviceCategory");
CREATE INDEX IF NOT EXISTS "analytics_daily_summaries_summaryDate_idx" ON "analytics_daily_summaries"("summaryDate");

CREATE INDEX IF NOT EXISTS "analytics_retention_logs_createdAt_idx" ON "analytics_retention_logs"("createdAt");
