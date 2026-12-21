-- ============================================================================
-- Phase 15 Additive-Only Migration Draft (REVIEW ONLY - DO NOT APPLY BLINDLY)
-- 目的：擴充通用題庫、題目關聯與 AI 候選審核表，完全不修改或刪除既有 83 張表。
-- ============================================================================

CREATE TABLE IF NOT EXISTS "QuestionBank" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "subject" TEXT NOT NULL,
  "visibility" TEXT NOT NULL DEFAULT 'private', -- private | classroom | public
  "classroomId" TEXT,
  "ownerId" TEXT NOT NULL,
  "tagsJson" JSONB NOT NULL DEFAULT '[]',
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuestionBank_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QuestionBank_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "QuestionBank_classroomId_fkey" FOREIGN KEY ("classroomId") REFERENCES "Class"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "QuestionBank_ownerId_visibility_idx" ON "QuestionBank"("ownerId", "visibility");
CREATE INDEX IF NOT EXISTS "QuestionBank_classroomId_idx" ON "QuestionBank"("classroomId");

CREATE TABLE IF NOT EXISTS "QuestionBankItem" (
  "id" TEXT NOT NULL,
  "bankId" TEXT NOT NULL,
  "questionId" TEXT NOT NULL,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuestionBankItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QuestionBankItem_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "QuestionBank"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "QuestionBankItem_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "QuestionBankItem_bankId_questionId_key" ON "QuestionBankItem"("bankId", "questionId");

CREATE TABLE IF NOT EXISTS "QuestionBankCandidate" (
  "id" TEXT NOT NULL,
  "bankId" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "questionType" TEXT NOT NULL DEFAULT 'SHORT_ANSWER',
  "optionsJson" JSONB NOT NULL DEFAULT '[]',
  "correctAnswer" TEXT NOT NULL,
  "explanation" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT '未分類',
  "difficulty" TEXT NOT NULL DEFAULT 'medium',
  "sourceMaterial" TEXT NOT NULL,
  "sourcePage" INTEGER,
  "sourceSegment" TEXT,
  "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  "status" TEXT NOT NULL DEFAULT 'PENDING_REVIEW', -- PENDING_REVIEW | APPROVED | REJECTED
  "providerCategory" TEXT NOT NULL DEFAULT 'LOCAL_RAG_FALLBACK',
  "createdBy" TEXT NOT NULL,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuestionBankCandidate_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "QuestionBankCandidate_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "QuestionBank"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "QuestionBankCandidate_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "QuestionBankCandidate_bankId_status_idx" ON "QuestionBankCandidate"("bankId", "status");

-- ============================================================================
-- SAFE ROLLBACK SCRIPT (僅於尚未正式寫入資料前使用)
-- ============================================================================
-- DROP TABLE IF EXISTS "QuestionBankCandidate";
-- DROP TABLE IF EXISTS "QuestionBankItem";
-- DROP TABLE IF EXISTS "QuestionBank";
