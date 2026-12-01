-- Sync Prisma migrations with schema.prisma (resolving 7 columns + 1 index drift across 3 tables)
-- Safe and idempotent for databases previously synchronized via `prisma db push`.

-- AlterTable: ExamAttempt
ALTER TABLE "ExamAttempt"
  ADD COLUMN IF NOT EXISTS "assignedQuestionIds" TEXT;

-- AlterTable: PracticalTask
ALTER TABLE "PracticalTask"
  ADD COLUMN IF NOT EXISTS "defaultJsCode" TEXT;

-- AlterTable: PracticalProgress
ALTER TABLE "PracticalProgress"
  ADD COLUMN IF NOT EXISTS "savedJsCode" TEXT;

-- AlterTable: WrongQuestionRecord
ALTER TABLE "WrongQuestionRecord"
  ADD COLUMN IF NOT EXISTS "consecutiveCorrectCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "masteryStatus" TEXT NOT NULL DEFAULT 'UNRESOLVED',
  ADD COLUMN IF NOT EXISTS "firstWrongAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "lastAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex: WrongQuestionRecord(userId, masteryStatus)
CREATE INDEX IF NOT EXISTS "WrongQuestionRecord_userId_masteryStatus_idx"
  ON "WrongQuestionRecord"("userId", "masteryStatus");
