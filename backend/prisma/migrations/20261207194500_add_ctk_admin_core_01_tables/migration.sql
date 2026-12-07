-- AlterTable
ALTER TABLE "Announcement" ADD COLUMN     "classId" TEXT,
ADD COLUMN     "scheduledAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "reviewStatus" TEXT NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "sourceOrigin" TEXT NOT NULL DEFAULT 'OFFICIAL_SOURCE',
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "QuestionRevision" (
    "id" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "note" TEXT,
    "snapshotJson" JSONB NOT NULL,
    "editedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HtmlMaterial" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'PRACTICAL_REF',
    "description" TEXT,
    "entryFile" TEXT NOT NULL DEFAULT 'index.html',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "accessLevel" TEXT NOT NULL DEFAULT 'PUBLIC',
    "version" INTEGER NOT NULL DEFAULT 1,
    "totalBytes" INTEGER NOT NULL DEFAULT 0,
    "fileCount" INTEGER NOT NULL DEFAULT 0,
    "filesManifestJson" JSONB NOT NULL DEFAULT '[]',
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HtmlMaterial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HtmlMaterialFile" (
    "id" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "relativePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "encoding" TEXT NOT NULL DEFAULT 'utf8',
    "contentText" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "sha256Hash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HtmlMaterialFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HtmlMaterialRevision" (
    "id" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "entryFile" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "summaryNote" TEXT,
    "filesSnapshotJson" JSONB NOT NULL DEFAULT '[]',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HtmlMaterialRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GameConfigSetting" (
    "id" TEXT NOT NULL,
    "gameType" TEXT NOT NULL,
    "gameName" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "timeLimitSeconds" INTEGER NOT NULL DEFAULT 0,
    "tolerancePercentage" INTEGER NOT NULL DEFAULT 0,
    "scoreMultiplier" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "levelCount" INTEGER NOT NULL DEFAULT 4,
    "questionCount" INTEGER NOT NULL DEFAULT 10,
    "paramsJson" JSONB NOT NULL DEFAULT '{}',
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameConfigSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GamePlaySession" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "gameType" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "score" INTEGER NOT NULL DEFAULT 0,
    "accuracyPct" INTEGER,
    "durationSeconds" INTEGER NOT NULL DEFAULT 0,
    "completed" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GamePlaySession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BackupRecord" (
    "id" TEXT NOT NULL,
    "backupType" TEXT NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'LOCAL_DEV',
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "targetLabel" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "checksumSha256" TEXT,
    "summaryJson" JSONB,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BackupRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeploymentLog" (
    "id" TEXT NOT NULL,
    "environment" TEXT NOT NULL,
    "serviceName" TEXT NOT NULL,
    "gitBranch" TEXT,
    "gitSha" TEXT,
    "status" TEXT NOT NULL,
    "notes" TEXT,
    "metadataJson" JSONB,
    "recordedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeploymentLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QuestionRevision_questionId_version_idx" ON "QuestionRevision"("questionId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "HtmlMaterial_slug_key" ON "HtmlMaterial"("slug");

-- CreateIndex
CREATE INDEX "HtmlMaterial_status_category_idx" ON "HtmlMaterial"("status", "category");

-- CreateIndex
CREATE INDEX "HtmlMaterial_updatedAt_idx" ON "HtmlMaterial"("updatedAt");

-- CreateIndex
CREATE INDEX "HtmlMaterialFile_materialId_idx" ON "HtmlMaterialFile"("materialId");

-- CreateIndex
CREATE UNIQUE INDEX "HtmlMaterialFile_materialId_relativePath_key" ON "HtmlMaterialFile"("materialId", "relativePath");

-- CreateIndex
CREATE INDEX "HtmlMaterialRevision_materialId_version_idx" ON "HtmlMaterialRevision"("materialId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "GameConfigSetting_gameType_key" ON "GameConfigSetting"("gameType");

-- CreateIndex
CREATE INDEX "GameConfigSetting_isEnabled_idx" ON "GameConfigSetting"("isEnabled");

-- CreateIndex
CREATE INDEX "GamePlaySession_gameType_createdAt_idx" ON "GamePlaySession"("gameType", "createdAt");

-- CreateIndex
CREATE INDEX "GamePlaySession_userId_createdAt_idx" ON "GamePlaySession"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "BackupRecord_createdAt_idx" ON "BackupRecord"("createdAt");

-- CreateIndex
CREATE INDEX "BackupRecord_backupType_idx" ON "BackupRecord"("backupType");

-- CreateIndex
CREATE INDEX "DeploymentLog_environment_createdAt_idx" ON "DeploymentLog"("environment", "createdAt");

-- CreateIndex
CREATE INDEX "Announcement_scheduledAt_idx" ON "Announcement"("scheduledAt");

-- CreateIndex
CREATE INDEX "Announcement_classId_idx" ON "Announcement"("classId");

-- CreateIndex
CREATE INDEX "Question_sourceOrigin_idx" ON "Question"("sourceOrigin");

-- CreateIndex
CREATE INDEX "Question_reviewStatus_idx" ON "Question"("reviewStatus");

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionRevision" ADD CONSTRAINT "QuestionRevision_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionRevision" ADD CONSTRAINT "QuestionRevision_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HtmlMaterial" ADD CONSTRAINT "HtmlMaterial_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HtmlMaterial" ADD CONSTRAINT "HtmlMaterial_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HtmlMaterialFile" ADD CONSTRAINT "HtmlMaterialFile_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "HtmlMaterial"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HtmlMaterialRevision" ADD CONSTRAINT "HtmlMaterialRevision_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "HtmlMaterial"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HtmlMaterialRevision" ADD CONSTRAINT "HtmlMaterialRevision_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameConfigSetting" ADD CONSTRAINT "GameConfigSetting_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GamePlaySession" ADD CONSTRAINT "GamePlaySession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BackupRecord" ADD CONSTRAINT "BackupRecord_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeploymentLog" ADD CONSTRAINT "DeploymentLog_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

