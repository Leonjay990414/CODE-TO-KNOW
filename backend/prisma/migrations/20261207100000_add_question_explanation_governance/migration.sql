-- Non-destructive migration for QuestionExplanationRecord (605 deep theory explanation governance)

CREATE TABLE IF NOT EXISTS "QuestionExplanationRecord" (
    "id" TEXT NOT NULL,
    "questionKey" TEXT NOT NULL,
    "officialNumber" INTEGER,
    "officialSection" TEXT,
    "conceptTag" TEXT NOT NULL,
    "examPoint" TEXT NOT NULL,
    "correctAnalysis" TEXT NOT NULL,
    "distractorAnalysisJson" JSONB NOT NULL DEFAULT '[]',
    "practicalApplication" TEXT NOT NULL,
    "memoryTip" TEXT NOT NULL,
    "relatedConceptsJson" JSONB NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'VERIFIED',
    "reviewReason" TEXT,
    "source" TEXT NOT NULL DEFAULT 'CURATED_KNOWLEDGE_BASE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionExplanationRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "QuestionExplanationRecord_questionKey_key" ON "QuestionExplanationRecord"("questionKey");
CREATE INDEX IF NOT EXISTS "QuestionExplanationRecord_officialSection_status_idx" ON "QuestionExplanationRecord"("officialSection", "status");
CREATE INDEX IF NOT EXISTS "QuestionExplanationRecord_status_updatedAt_idx" ON "QuestionExplanationRecord"("status", "updatedAt");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QuestionExplanationRecord_verifiedById_fkey') THEN
    ALTER TABLE "QuestionExplanationRecord"
      ADD CONSTRAINT "QuestionExplanationRecord_verifiedById_fkey"
      FOREIGN KEY ("verifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'QuestionExplanationRecord_updatedById_fkey') THEN
    ALTER TABLE "QuestionExplanationRecord"
      ADD CONSTRAINT "QuestionExplanationRecord_updatedById_fkey"
      FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
