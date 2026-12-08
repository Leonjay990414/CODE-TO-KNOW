-- AlterTable
ALTER TABLE "ClassAssignment" ADD COLUMN     "examPaperVersionId" TEXT;

-- AlterTable
ALTER TABLE "ExamAnswerSnapshot" ADD COLUMN     "correctOptionIds" TEXT,
ADD COLUMN     "selectedOptionIds" TEXT;

-- AlterTable
ALTER TABLE "ExamAttempt" ADD COLUMN     "assignmentId" TEXT,
ADD COLUMN     "draftAnswersJson" TEXT,
ADD COLUMN     "draftMarkedJson" TEXT,
ADD COLUMN     "optionOrderMapJson" TEXT,
ADD COLUMN     "optionOrderMode" TEXT NOT NULL DEFAULT 'RANDOM',
ADD COLUMN     "paperVersionId" TEXT,
ADD COLUMN     "questionOrderMode" TEXT NOT NULL DEFAULT 'RANDOM',
ADD COLUMN     "randomSeed" TEXT;

-- AlterTable
ALTER TABLE "ExamPaper" ADD COLUMN     "allowRetry" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "availableFrom" TIMESTAMP(3),
ADD COLUMN     "availableUntil" TIMESTAMP(3),
ADD COLUMN     "creatorId" TEXT,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "drawStrategy" TEXT NOT NULL DEFAULT 'STRATIFIED',
ADD COLUMN     "optionOrderMode" TEXT NOT NULL DEFAULT 'RANDOM',
ADD COLUMN     "paperMode" TEXT NOT NULL DEFAULT 'OFFICIAL_MOCK',
ADD COLUMN     "pointsPerQuestion" DOUBLE PRECISION NOT NULL DEFAULT 1.25,
ADD COLUMN     "questionOrderMode" TEXT NOT NULL DEFAULT 'RANDOM',
ADD COLUMN     "randomizeDraw" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "randomizeOptions" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "randomizeQuestions" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "sectionRatioJson" JSONB,
ADD COLUMN     "showCorrectAnswer" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "showExplanation" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "typeRatioJson" JSONB;

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "categoryTag" TEXT,
ADD COLUMN     "chapter" TEXT,
ADD COLUMN     "explanationStatus" TEXT NOT NULL DEFAULT 'VERIFIED';

-- AlterTable
ALTER TABLE "QuestionExplanationRecord" ADD COLUMN     "officialSource" TEXT;

-- CreateTable
CREATE TABLE "ExamPaperItem" (
    "id" TEXT NOT NULL,
    "examPaperId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL,
    "points" DOUBLE PRECISION,
    "customNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamPaperItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamPaperVersion" (
    "id" TEXT NOT NULL,
    "examPaperId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "versionLabel" TEXT NOT NULL,
    "versionType" TEXT NOT NULL DEFAULT 'FIXED_ORDER',
    "randomSeed" TEXT NOT NULL,
    "questionOrderJson" JSONB NOT NULL,
    "optionOrderMapJson" JSONB NOT NULL,
    "configSnapshotJson" JSONB NOT NULL,
    "targetClassId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamPaperVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeacherQuestionCuration" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "isExcluded" BOOLEAN NOT NULL DEFAULT false,
    "customCategory" TEXT,
    "customDifficulty" TEXT,
    "teacherNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeacherQuestionCuration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExamPaperItem_examPaperId_displayOrder_idx" ON "ExamPaperItem"("examPaperId", "displayOrder");

-- CreateIndex
CREATE INDEX "ExamPaperItem_questionId_idx" ON "ExamPaperItem"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamPaperItem_examPaperId_questionId_key" ON "ExamPaperItem"("examPaperId", "questionId");

-- CreateIndex
CREATE INDEX "ExamPaperVersion_examPaperId_idx" ON "ExamPaperVersion"("examPaperId");

-- CreateIndex
CREATE INDEX "ExamPaperVersion_targetClassId_idx" ON "ExamPaperVersion"("targetClassId");

-- CreateIndex
CREATE UNIQUE INDEX "ExamPaperVersion_examPaperId_versionNumber_key" ON "ExamPaperVersion"("examPaperId", "versionNumber");

-- CreateIndex
CREATE INDEX "TeacherQuestionCuration_teacherId_isExcluded_idx" ON "TeacherQuestionCuration"("teacherId", "isExcluded");

-- CreateIndex
CREATE INDEX "TeacherQuestionCuration_questionId_idx" ON "TeacherQuestionCuration"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX "TeacherQuestionCuration_teacherId_questionId_key" ON "TeacherQuestionCuration"("teacherId", "questionId");

-- CreateIndex
CREATE INDEX "ClassAssignment_examPaperVersionId_idx" ON "ClassAssignment"("examPaperVersionId");

-- CreateIndex
CREATE INDEX "ExamAttempt_paperVersionId_idx" ON "ExamAttempt"("paperVersionId");

-- CreateIndex
CREATE INDEX "ExamAttempt_assignmentId_idx" ON "ExamAttempt"("assignmentId");

-- CreateIndex
CREATE INDEX "ExamPaper_creatorId_idx" ON "ExamPaper"("creatorId");

-- AddForeignKey
ALTER TABLE "ClassAssignment" ADD CONSTRAINT "ClassAssignment_examPaperVersionId_fkey" FOREIGN KEY ("examPaperVersionId") REFERENCES "ExamPaperVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamPaper" ADD CONSTRAINT "ExamPaper_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamAttempt" ADD CONSTRAINT "ExamAttempt_paperVersionId_fkey" FOREIGN KEY ("paperVersionId") REFERENCES "ExamPaperVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamAttempt" ADD CONSTRAINT "ExamAttempt_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "ClassAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamPaperItem" ADD CONSTRAINT "ExamPaperItem_examPaperId_fkey" FOREIGN KEY ("examPaperId") REFERENCES "ExamPaper"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamPaperItem" ADD CONSTRAINT "ExamPaperItem_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamPaperVersion" ADD CONSTRAINT "ExamPaperVersion_examPaperId_fkey" FOREIGN KEY ("examPaperId") REFERENCES "ExamPaper"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamPaperVersion" ADD CONSTRAINT "ExamPaperVersion_targetClassId_fkey" FOREIGN KEY ("targetClassId") REFERENCES "Class"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamPaperVersion" ADD CONSTRAINT "ExamPaperVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherQuestionCuration" ADD CONSTRAINT "TeacherQuestionCuration_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherQuestionCuration" ADD CONSTRAINT "TeacherQuestionCuration_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;
