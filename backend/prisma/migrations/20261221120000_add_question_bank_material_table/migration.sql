-- Phase 25 Additive-Only Migration: QuestionBankMaterial for persistent member material metadata
-- Preserves all existing tables and user data.

CREATE TABLE IF NOT EXISTS "QuestionBankMaterial" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "bankId" TEXT,
  "fileName" TEXT NOT NULL,
  "fileFormat" TEXT NOT NULL,
  "parseStatus" TEXT NOT NULL DEFAULT 'PARSED',
  "storageKey" TEXT,
  "extractedText" TEXT,
  "sizeBytes" INTEGER NOT NULL DEFAULT 0,
  "pageCount" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuestionBankMaterial_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QuestionBankMaterial_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "QuestionBank"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "QuestionBankMaterial_ownerId_createdAt_idx" ON "QuestionBankMaterial"("ownerId", "createdAt");
CREATE INDEX IF NOT EXISTS "QuestionBankMaterial_bankId_idx" ON "QuestionBankMaterial"("bankId");
