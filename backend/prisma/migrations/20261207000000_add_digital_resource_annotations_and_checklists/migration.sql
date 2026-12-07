-- Additive Migration #8: Digital Resource Center (UserResourceAnnotation, UserPracticalChecklist, AdminManagedResource)
-- Strictly non-destructive (CREATE TABLE IF NOT EXISTS only; preserves all existing tables and data).

CREATE TABLE IF NOT EXISTS "UserResourceAnnotation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assetKey" TEXT NOT NULL,
    "pageNumber" INTEGER NOT NULL DEFAULT 1,
    "annotationsJson" JSONB NOT NULL DEFAULT '[]',
    "personalNote" TEXT,
    "readingPage" INTEGER NOT NULL DEFAULT 1,
    "bookmarked" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserResourceAnnotation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "UserPracticalChecklist" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "taskNumber" INTEGER NOT NULL,
    "itemKey" TEXT NOT NULL,
    "isChecked" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserPracticalChecklist_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "AdminManagedResource" (
    "id" TEXT NOT NULL,
    "resourceKey" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "subjectCode" TEXT,
    "taskNumber" INTEGER,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
    "fileSizeBytes" INTEGER NOT NULL DEFAULT 0,
    "versionTag" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "storageKey" TEXT,
    "notes" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminManagedResource_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "UserResourceAnnotation_userId_assetKey_pageNumber_key" ON "UserResourceAnnotation"("userId", "assetKey", "pageNumber");
CREATE INDEX IF NOT EXISTS "UserResourceAnnotation_userId_assetKey_idx" ON "UserResourceAnnotation"("userId", "assetKey");
CREATE INDEX IF NOT EXISTS "UserResourceAnnotation_userId_bookmarked_idx" ON "UserResourceAnnotation"("userId", "bookmarked");

CREATE UNIQUE INDEX IF NOT EXISTS "UserPracticalChecklist_userId_taskNumber_itemKey_key" ON "UserPracticalChecklist"("userId", "taskNumber", "itemKey");
CREATE INDEX IF NOT EXISTS "UserPracticalChecklist_userId_taskNumber_idx" ON "UserPracticalChecklist"("userId", "taskNumber");

CREATE UNIQUE INDEX IF NOT EXISTS "AdminManagedResource_resourceKey_key" ON "AdminManagedResource"("resourceKey");
CREATE INDEX IF NOT EXISTS "AdminManagedResource_domain_isActive_idx" ON "AdminManagedResource"("domain", "isActive");
CREATE INDEX IF NOT EXISTS "AdminManagedResource_taskNumber_idx" ON "AdminManagedResource"("taskNumber");

DO $$ BEGIN
  ALTER TABLE "UserResourceAnnotation" ADD CONSTRAINT "UserResourceAnnotation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "UserPracticalChecklist" ADD CONSTRAINT "UserPracticalChecklist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "AdminManagedResource" ADD CONSTRAINT "AdminManagedResource_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
