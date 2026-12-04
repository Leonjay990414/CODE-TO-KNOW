-- CTK-TEACHER-VERIFICATION BATCH 02 Additive Migration (Staging Only; Zero Drops / Zero Data Loss)
-- Extends TeacherApplication with revision tracking + reviewer FK, and adds
-- TeacherVerificationDocument (private storage metadata) & TeacherApplicationReviewLog (Append-Only).

-- AlterTable: additive nullable/default columns on TeacherApplication
ALTER TABLE "TeacherApplication"
  ADD COLUMN IF NOT EXISTS "revisionDueAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "revisionCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable: TeacherVerificationDocument
CREATE TABLE "TeacherVerificationDocument" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "uploaderUserId" TEXT NOT NULL,
    "storageBucket" TEXT NOT NULL DEFAULT 'teacher-verification-docs',
    "storageKey" TEXT NOT NULL,
    "originalFileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSizeBytes" INTEGER NOT NULL,
    "sha256Hash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3),
    "purgedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeacherVerificationDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable: TeacherApplicationReviewLog (Double Append-Only via RLS & Table ACL)
CREATE TABLE "TeacherApplicationReviewLog" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorRole" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "previousStatus" TEXT,
    "nextStatus" TEXT,
    "note" TEXT,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeacherApplicationReviewLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "TeacherApplication_reviewedBy_idx" ON "TeacherApplication"("reviewedBy");

CREATE UNIQUE INDEX "TeacherVerificationDocument_storageKey_key" ON "TeacherVerificationDocument"("storageKey");
CREATE INDEX "TeacherVerificationDocument_applicationId_status_idx" ON "TeacherVerificationDocument"("applicationId", "status");
CREATE INDEX "TeacherVerificationDocument_expiresAt_status_idx" ON "TeacherVerificationDocument"("expiresAt", "status");
CREATE INDEX "TeacherVerificationDocument_uploaderUserId_idx" ON "TeacherVerificationDocument"("uploaderUserId");

CREATE INDEX "TeacherApplicationReviewLog_applicationId_createdAt_idx" ON "TeacherApplicationReviewLog"("applicationId", "createdAt");
CREATE INDEX "TeacherApplicationReviewLog_actorUserId_createdAt_idx" ON "TeacherApplicationReviewLog"("actorUserId", "createdAt");
CREATE INDEX "TeacherApplicationReviewLog_action_createdAt_idx" ON "TeacherApplicationReviewLog"("action", "createdAt");

-- AddForeignKey
ALTER TABLE "TeacherApplication"
  ADD CONSTRAINT "TeacherApplication_reviewedBy_fkey"
  FOREIGN KEY ("reviewedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TeacherVerificationDocument"
  ADD CONSTRAINT "TeacherVerificationDocument_applicationId_fkey"
  FOREIGN KEY ("applicationId") REFERENCES "TeacherApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TeacherVerificationDocument"
  ADD CONSTRAINT "TeacherVerificationDocument_uploaderUserId_fkey"
  FOREIGN KEY ("uploaderUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TeacherApplicationReviewLog"
  ADD CONSTRAINT "TeacherApplicationReviewLog_applicationId_fkey"
  FOREIGN KEY ("applicationId") REFERENCES "TeacherApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TeacherApplicationReviewLog"
  ADD CONSTRAINT "TeacherApplicationReviewLog_actorUserId_fkey"
  FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
