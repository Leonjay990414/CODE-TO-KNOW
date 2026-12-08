-- CreateTable
CREATE TABLE IF NOT EXISTS "PdfResource" (
    "id" TEXT NOT NULL,
    "resourceKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "domain" TEXT NOT NULL DEFAULT 'THEORY',
    "certificationCode" TEXT,
    "subjectCode" TEXT,
    "taskNumber" INTEGER,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
    "fileSizeBytes" INTEGER NOT NULL DEFAULT 0,
    "sha256" TEXT,
    "versionNumber" INTEGER NOT NULL DEFAULT 1,
    "versionTag" TEXT,
    "pageCount" INTEGER NOT NULL DEFAULT 0,
    "hasTextLayer" BOOLEAN NOT NULL DEFAULT false,
    "isScanned" BOOLEAN NOT NULL DEFAULT false,
    "ocrStatus" TEXT NOT NULL DEFAULT 'NOT_NEEDED',
    "ocrTextJson" JSONB,
    "visibility" TEXT NOT NULL DEFAULT 'PUBLIC',
    "storageType" TEXT NOT NULL DEFAULT 'BUNDLE',
    "storageKey" TEXT,
    "ownerUserId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PdfResource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "PdfQuestionLink" (
    "id" TEXT NOT NULL,
    "pdfResourceId" TEXT NOT NULL,
    "questionId" TEXT,
    "questionKey" TEXT NOT NULL,
    "officialNumber" INTEGER,
    "pageNumber" INTEGER NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "width" DOUBLE PRECISION NOT NULL,
    "height" DOUBLE PRECISION NOT NULL,
    "coordinateSystem" TEXT NOT NULL DEFAULT 'NORMALIZED_TOP_LEFT_V1',
    "pdfVersion" INTEGER NOT NULL DEFAULT 1,
    "textExcerpt" TEXT,
    "linkType" TEXT NOT NULL DEFAULT 'QUESTION_REGION',
    "matchMethod" TEXT NOT NULL DEFAULT 'MANUAL',
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "verificationStatus" TEXT NOT NULL DEFAULT 'NEEDS_REVIEW',
    "sourceLabel" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PdfQuestionLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "PdfBookmark" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "pdfResourceId" TEXT,
    "assetKey" TEXT NOT NULL,
    "pageNumber" INTEGER NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PdfBookmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "PdfReadingProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "pdfResourceId" TEXT,
    "assetKey" TEXT NOT NULL,
    "lastPage" INTEGER NOT NULL DEFAULT 1,
    "totalPages" INTEGER NOT NULL DEFAULT 0,
    "zoomScale" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "fitMode" TEXT NOT NULL DEFAULT 'FIT_WIDTH',
    "lastOpenedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PdfReadingProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "PdfUploadRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "pdfResourceId" TEXT NOT NULL,
    "assetKey" TEXT NOT NULL,
    "originalFileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
    "fileSizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "visibility" TEXT NOT NULL DEFAULT 'PRIVATE',
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PdfUploadRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "PdfResource_resourceKey_key" ON "PdfResource"("resourceKey");
CREATE INDEX IF NOT EXISTS "PdfResource_domain_isActive_idx" ON "PdfResource"("domain", "isActive");
CREATE INDEX IF NOT EXISTS "PdfResource_subjectCode_idx" ON "PdfResource"("subjectCode");
CREATE INDEX IF NOT EXISTS "PdfResource_taskNumber_idx" ON "PdfResource"("taskNumber");
CREATE INDEX IF NOT EXISTS "PdfResource_ownerUserId_visibility_idx" ON "PdfResource"("ownerUserId", "visibility");

CREATE UNIQUE INDEX IF NOT EXISTS "PdfQuestionLink_pdfResourceId_questionKey_pageNumber_pdfVersi_key" ON "PdfQuestionLink"("pdfResourceId", "questionKey", "pageNumber", "pdfVersion", "x", "y");
CREATE INDEX IF NOT EXISTS "PdfQuestionLink_pdfResourceId_pageNumber_pdfVersion_idx" ON "PdfQuestionLink"("pdfResourceId", "pageNumber", "pdfVersion");
CREATE INDEX IF NOT EXISTS "PdfQuestionLink_questionId_idx" ON "PdfQuestionLink"("questionId");
CREATE INDEX IF NOT EXISTS "PdfQuestionLink_questionKey_idx" ON "PdfQuestionLink"("questionKey");
CREATE INDEX IF NOT EXISTS "PdfQuestionLink_verificationStatus_idx" ON "PdfQuestionLink"("verificationStatus");

CREATE UNIQUE INDEX IF NOT EXISTS "PdfBookmark_userId_assetKey_pageNumber_key" ON "PdfBookmark"("userId", "assetKey", "pageNumber");
CREATE INDEX IF NOT EXISTS "PdfBookmark_userId_updatedAt_idx" ON "PdfBookmark"("userId", "updatedAt");

CREATE UNIQUE INDEX IF NOT EXISTS "PdfReadingProgress_userId_assetKey_key" ON "PdfReadingProgress"("userId", "assetKey");
CREATE INDEX IF NOT EXISTS "PdfReadingProgress_userId_lastOpenedAt_idx" ON "PdfReadingProgress"("userId", "lastOpenedAt");

CREATE UNIQUE INDEX IF NOT EXISTS "PdfUploadRecord_assetKey_key" ON "PdfUploadRecord"("assetKey");
CREATE INDEX IF NOT EXISTS "PdfUploadRecord_userId_isDeleted_createdAt_idx" ON "PdfUploadRecord"("userId", "isDeleted", "createdAt");

-- AddForeignKey
ALTER TABLE "PdfResource" ADD CONSTRAINT "PdfResource_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PdfQuestionLink" ADD CONSTRAINT "PdfQuestionLink_pdfResourceId_fkey" FOREIGN KEY ("pdfResourceId") REFERENCES "PdfResource"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PdfQuestionLink" ADD CONSTRAINT "PdfQuestionLink_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PdfQuestionLink" ADD CONSTRAINT "PdfQuestionLink_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PdfBookmark" ADD CONSTRAINT "PdfBookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PdfBookmark" ADD CONSTRAINT "PdfBookmark_pdfResourceId_fkey" FOREIGN KEY ("pdfResourceId") REFERENCES "PdfResource"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PdfReadingProgress" ADD CONSTRAINT "PdfReadingProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PdfReadingProgress" ADD CONSTRAINT "PdfReadingProgress_pdfResourceId_fkey" FOREIGN KEY ("pdfResourceId") REFERENCES "PdfResource"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PdfUploadRecord" ADD CONSTRAINT "PdfUploadRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PdfUploadRecord" ADD CONSTRAINT "PdfUploadRecord_pdfResourceId_fkey" FOREIGN KEY ("pdfResourceId") REFERENCES "PdfResource"("id") ON DELETE CASCADE ON UPDATE CASCADE;
