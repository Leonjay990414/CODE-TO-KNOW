-- AlterTable
ALTER TABLE "TeacherApplication" ADD COLUMN     "syncVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatarPresetId" TEXT DEFAULT 'preset-scholar',
ADD COLUMN     "avatarType" TEXT NOT NULL DEFAULT 'PRESET',
ADD COLUMN     "birthday" DATE,
ADD COLUMN     "gender" TEXT DEFAULT 'UNDISCLOSED',
ADD COLUMN     "lastOriginEnv" TEXT,
ADD COLUMN     "syncVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "UserProfile" ADD COLUMN     "syncVersion" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "VerificationChallenge" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "purpose" TEXT NOT NULL,
    "targetEmail" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfileChangeLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "changedFields" JSONB NOT NULL,
    "verificationId" TEXT,
    "previousSnapshot" JSONB,
    "newSnapshot" JSONB,
    "originEnv" TEXT NOT NULL DEFAULT 'local',
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProfileChangeLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncOutboxEvent" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "opType" TEXT NOT NULL,
    "baseVersion" INTEGER NOT NULL,
    "newVersion" INTEGER NOT NULL,
    "payloadJson" JSONB NOT NULL,
    "originEnv" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "nextRetryAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dispatchedAt" TIMESTAMP(3),

    CONSTRAINT "SyncOutboxEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncInboxReceipt" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "sourceEnv" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncInboxReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncConflictQueue" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "sourceEnv" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "localVersion" INTEGER NOT NULL,
    "remoteBaseVersion" INTEGER NOT NULL,
    "remoteNewVersion" INTEGER NOT NULL,
    "localSnapshot" JSONB NOT NULL,
    "remotePayload" JSONB NOT NULL,
    "conflictFields" JSONB NOT NULL,
    "resolution" TEXT NOT NULL DEFAULT 'PENDING',
    "resolvedBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncConflictQueue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncWatermark" (
    "id" TEXT NOT NULL,
    "peerEnv" TEXT NOT NULL,
    "lastPulledAt" TIMESTAMP(3),
    "lastPushedAt" TIMESTAMP(3),
    "lastPullEventId" TEXT,
    "lastPushEventId" TEXT,
    "lastSyncStatus" TEXT NOT NULL DEFAULT 'IDLE',
    "lastError" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SyncWatermark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncAuditLog" (
    "id" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "peerEnv" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "eventsExamined" INTEGER NOT NULL DEFAULT 0,
    "eventsApplied" INTEGER NOT NULL DEFAULT 0,
    "duplicatesSkipped" INTEGER NOT NULL DEFAULT 0,
    "conflictsDetected" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "summaryJson" JSONB NOT NULL,
    "actorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VerificationChallenge_targetEmail_purpose_usedAt_idx" ON "VerificationChallenge"("targetEmail", "purpose", "usedAt");

-- CreateIndex
CREATE INDEX "VerificationChallenge_userId_purpose_usedAt_idx" ON "VerificationChallenge"("userId", "purpose", "usedAt");

-- CreateIndex
CREATE INDEX "VerificationChallenge_expiresAt_idx" ON "VerificationChallenge"("expiresAt");

-- CreateIndex
CREATE INDEX "ProfileChangeLog_userId_createdAt_idx" ON "ProfileChangeLog"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SyncOutboxEvent_eventId_key" ON "SyncOutboxEvent"("eventId");

-- CreateIndex
CREATE INDEX "SyncOutboxEvent_status_nextRetryAt_createdAt_idx" ON "SyncOutboxEvent"("status", "nextRetryAt", "createdAt");

-- CreateIndex
CREATE INDEX "SyncOutboxEvent_entityType_entityId_idx" ON "SyncOutboxEvent"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "SyncInboxReceipt_eventId_key" ON "SyncInboxReceipt"("eventId");

-- CreateIndex
CREATE INDEX "SyncInboxReceipt_sourceEnv_appliedAt_idx" ON "SyncInboxReceipt"("sourceEnv", "appliedAt");

-- CreateIndex
CREATE INDEX "SyncInboxReceipt_entityType_entityId_idx" ON "SyncInboxReceipt"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "SyncConflictQueue_eventId_key" ON "SyncConflictQueue"("eventId");

-- CreateIndex
CREATE INDEX "SyncConflictQueue_resolution_createdAt_idx" ON "SyncConflictQueue"("resolution", "createdAt");

-- CreateIndex
CREATE INDEX "SyncConflictQueue_entityType_entityId_idx" ON "SyncConflictQueue"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "SyncWatermark_peerEnv_key" ON "SyncWatermark"("peerEnv");

-- CreateIndex
CREATE INDEX "SyncAuditLog_peerEnv_createdAt_idx" ON "SyncAuditLog"("peerEnv", "createdAt");

-- CreateIndex
CREATE INDEX "EmailVerificationToken_userId_usedAt_idx" ON "EmailVerificationToken"("userId", "usedAt");

-- CreateIndex
CREATE INDEX "EmailVerificationToken_expiresAt_idx" ON "EmailVerificationToken"("expiresAt");

-- CreateIndex
CREATE INDEX "PasswordResetToken_userId_usedAt_idx" ON "PasswordResetToken"("userId", "usedAt");

-- CreateIndex
CREATE INDEX "PasswordResetToken_expiresAt_idx" ON "PasswordResetToken"("expiresAt");

-- CreateIndex
CREATE INDEX "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "User_deletedAt_idx" ON "User"("deletedAt");

-- CreateIndex
CREATE INDEX "User_updatedAt_idx" ON "User"("updatedAt");

-- AddForeignKey
ALTER TABLE "VerificationChallenge" ADD CONSTRAINT "VerificationChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileChangeLog" ADD CONSTRAINT "ProfileChangeLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

