-- Migration #6: CTK-RESOURCE-01 官方與教師教材資源庫
-- Strictly additive migration (safe for Staging; NEVER run on Production)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'LearningResourceScope') THEN
    CREATE TYPE "LearningResourceScope" AS ENUM (
      'PRACTICAL_HANDOUT',
      'PRACTICAL_REFERENCE',
      'PRACTICAL_STARTER',
      'THEORY_BANK',
      'OFFICIAL_EXAM_PDF',
      'AUDIO_TRACK',
      'OTHER_CERT'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ResourcePairingStatus') THEN
    CREATE TYPE "ResourcePairingStatus" AS ENUM (
      'CONFIRMED',
      'PROBABLE',
      'UNMATCHED',
      'MANUAL_REVIEW'
    );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "LearningResourceAsset" (
  "id" TEXT NOT NULL,
  "assetKey" TEXT NOT NULL,
  "scope" "LearningResourceScope" NOT NULL,
  "taskNumber" INTEGER,
  "subjectCode" TEXT,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "originalRelPath" TEXT NOT NULL,
  "originalFileName" TEXT NOT NULL,
  "extension" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "mimeMismatchDetected" BOOLEAN NOT NULL DEFAULT false,
  "mimeMismatchNote" TEXT,
  "fileSizeBytes" INTEGER NOT NULL,
  "sha256" TEXT NOT NULL,
  "storageBucket" TEXT,
  "storageKey" TEXT,
  "websiteTargetPage" TEXT,
  "versionTag" TEXT,
  "verificationStatus" TEXT NOT NULL DEFAULT 'VERIFIED',
  "isTeacherEdition" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LearningResourceAsset_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LearningResourceAsset_assetKey_key" ON "LearningResourceAsset"("assetKey");
CREATE INDEX IF NOT EXISTS "LearningResourceAsset_scope_taskNumber_idx" ON "LearningResourceAsset"("scope", "taskNumber");
CREATE INDEX IF NOT EXISTS "LearningResourceAsset_subjectCode_idx" ON "LearningResourceAsset"("subjectCode");
CREATE INDEX IF NOT EXISTS "LearningResourceAsset_verificationStatus_idx" ON "LearningResourceAsset"("verificationStatus");

CREATE TABLE IF NOT EXISTS "ResourceAudioPairing" (
  "id" TEXT NOT NULL,
  "pairingKey" TEXT NOT NULL,
  "domain" TEXT NOT NULL,
  "subjectCode" TEXT NOT NULL,
  "subjectTitle" TEXT NOT NULL,
  "taskNumber" INTEGER,
  "pdfFile" TEXT,
  "pdfVersionTag" TEXT,
  "audioFile" TEXT,
  "publishedAudioRel" TEXT,
  "audioVersionTag" TEXT,
  "status" "ResourcePairingStatus" NOT NULL DEFAULT 'MANUAL_REVIEW',
  "manualReviewRequired" BOOLEAN NOT NULL DEFAULT true,
  "evidence" TEXT NOT NULL,
  "audioDurationSec" DOUBLE PRECISION,
  "sourceSha256" TEXT,
  "publishedSha256" TEXT,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "ResourceAudioPairing_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ResourceAudioPairing_pairingKey_key" ON "ResourceAudioPairing"("pairingKey");
CREATE INDEX IF NOT EXISTS "ResourceAudioPairing_domain_status_idx" ON "ResourceAudioPairing"("domain", "status");
CREATE INDEX IF NOT EXISTS "ResourceAudioPairing_subjectCode_idx" ON "ResourceAudioPairing"("subjectCode");

CREATE TABLE IF NOT EXISTS "PracticalEditionChange" (
  "id" TEXT NOT NULL,
  "changeKey" TEXT NOT NULL,
  "taskNumber" INTEGER NOT NULL,
  "filePath" TEXT NOT NULL,
  "changeCategory" TEXT NOT NULL,
  "beforeSummary" TEXT NOT NULL,
  "afterSummary" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "specRef" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "PracticalEditionChange_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PracticalEditionChange_changeKey_key" ON "PracticalEditionChange"("changeKey");
CREATE INDEX IF NOT EXISTS "PracticalEditionChange_taskNumber_idx" ON "PracticalEditionChange"("taskNumber");

CREATE TABLE IF NOT EXISTS "ResourceAccessLog" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "assetId" TEXT,
  "assetKey" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ResourceAccessLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ResourceAccessLog_userId_createdAt_idx" ON "ResourceAccessLog"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "ResourceAccessLog_assetKey_createdAt_idx" ON "ResourceAccessLog"("assetKey", "createdAt");
CREATE INDEX IF NOT EXISTS "ResourceAccessLog_action_createdAt_idx" ON "ResourceAccessLog"("action", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResourceAudioPairing_reviewedById_fkey') THEN
    ALTER TABLE "ResourceAudioPairing"
      ADD CONSTRAINT "ResourceAudioPairing_reviewedById_fkey"
      FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResourceAccessLog_userId_fkey') THEN
    ALTER TABLE "ResourceAccessLog"
      ADD CONSTRAINT "ResourceAccessLog_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ResourceAccessLog_assetId_fkey') THEN
    ALTER TABLE "ResourceAccessLog"
      ADD CONSTRAINT "ResourceAccessLog_assetId_fkey"
      FOREIGN KEY ("assetId") REFERENCES "LearningResourceAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Re-sync RLS & Append-Only grants on Staging if helper function is installed
DO $$
BEGIN
  IF to_regprocedure('public.apply_ctk_staging_rls_policies()') IS NOT NULL THEN
    PERFORM public.apply_ctk_staging_rls_policies();
  END IF;
END $$;
