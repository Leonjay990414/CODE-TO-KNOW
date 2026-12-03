-- CTK-EMAIL-01 Additive Migration (Staging Only; Zero Drops / Zero Alterations to Existing Tables)
-- Reuses existing User, EmailVerificationToken, PasswordResetToken, Announcement, AnnouncementRead, AuditLog.

-- CreateEnum
CREATE TYPE "EmailNotificationCategory" AS ENUM (
    'EMAIL_VERIFICATION',
    'PASSWORD_RESET',
    'SECURITY_ALERT',
    'TEACHER_REVIEW',
    'SYSTEM_ANNOUNCEMENT',
    'EXAM_REMINDER',
    'PRACTICAL_REMINDER',
    'LEARNING_TASK'
);

-- CreateEnum
CREATE TYPE "EmailNotificationStatus" AS ENUM (
    'PENDING',
    'QUEUED',
    'SENDING',
    'SENT_TO_GAS',
    'FAILED',
    'SUPPRESSED',
    'DEAD_LETTER'
);

-- CreateEnum
CREATE TYPE "EmailQueueStatus" AS ENUM (
    'QUEUED',
    'LOCKED',
    'RETRYING',
    'COMPLETED',
    'DEAD_LETTER'
);

-- CreateEnum
CREATE TYPE "EmailDeliveryAttemptStatus" AS ENUM (
    'ACCEPTED_BY_GAS',
    'RETRY_SCHEDULED',
    'FAILED',
    'QUOTA_EXCEEDED',
    'REJECTED_SIGNATURE',
    'SUPPRESSED',
    'MOCKED',
    'DISABLED'
);

-- CreateTable
CREATE TABLE "EmailTemplate" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "EmailNotificationCategory" NOT NULL,
    "isMandatory" BOOLEAN NOT NULL DEFAULT false,
    "subjectTemplate" TEXT NOT NULL,
    "previewText" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emailAnnouncement" BOOLEAN NOT NULL DEFAULT true,
    "emailExamReminder" BOOLEAN NOT NULL DEFAULT true,
    "emailPracticalReminder" BOOLEAN NOT NULL DEFAULT true,
    "emailLearningTask" BOOLEAN NOT NULL DEFAULT true,
    "emailTeacherNotice" BOOLEAN NOT NULL DEFAULT true,
    "isGloballyMuted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailNotification" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "templateId" TEXT,
    "templateCode" TEXT NOT NULL,
    "category" "EmailNotificationCategory" NOT NULL,
    "isMandatory" BOOLEAN NOT NULL DEFAULT false,
    "recipientEmail" TEXT NOT NULL,
    "recipientMasked" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "payloadJson" JSONB NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "dedupeKey" TEXT NOT NULL,
    "status" "EmailNotificationStatus" NOT NULL DEFAULT 'PENDING',
    "suppressedReason" TEXT,
    "sentAt" TIMESTAMP(3),
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailQueue" (
    "id" TEXT NOT NULL,
    "notificationId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 50,
    "status" "EmailQueueStatus" NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "nextRetryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedAt" TIMESTAMP(3),
    "lockedBy" TEXT,
    "lastErrorCode" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailQueue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailDeliveryLog" (
    "id" TEXT NOT NULL,
    "notificationId" TEXT NOT NULL,
    "queueId" TEXT,
    "jobId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "status" "EmailDeliveryAttemptStatus" NOT NULL,
    "gasExecutionId" TEXT,
    "httpStatus" INTEGER,
    "remainingDailyQuota" INTEGER,
    "latencyMs" INTEGER,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailDeliveryLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailTemplate_code_key" ON "EmailTemplate"("code");

-- CreateIndex
CREATE INDEX "EmailTemplate_category_isActive_idx" ON "EmailTemplate"("category", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_key" ON "NotificationPreference"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailNotification_dedupeKey_key" ON "EmailNotification"("dedupeKey");

-- CreateIndex
CREATE INDEX "EmailNotification_userId_createdAt_idx" ON "EmailNotification"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "EmailNotification_userId_readAt_idx" ON "EmailNotification"("userId", "readAt");

-- CreateIndex
CREATE INDEX "EmailNotification_status_createdAt_idx" ON "EmailNotification"("status", "createdAt");

-- CreateIndex
CREATE INDEX "EmailNotification_category_createdAt_idx" ON "EmailNotification"("category", "createdAt");

-- CreateIndex
CREATE INDEX "EmailNotification_referenceType_referenceId_idx" ON "EmailNotification"("referenceType", "referenceId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailQueue_notificationId_key" ON "EmailQueue"("notificationId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailQueue_jobId_key" ON "EmailQueue"("jobId");

-- CreateIndex
CREATE INDEX "EmailQueue_status_nextRetryAt_priority_idx" ON "EmailQueue"("status", "nextRetryAt", "priority");

-- CreateIndex
CREATE INDEX "EmailQueue_lockedAt_idx" ON "EmailQueue"("lockedAt");

-- CreateIndex
CREATE INDEX "EmailDeliveryLog_notificationId_attemptNumber_idx" ON "EmailDeliveryLog"("notificationId", "attemptNumber");

-- CreateIndex
CREATE INDEX "EmailDeliveryLog_createdAt_idx" ON "EmailDeliveryLog"("createdAt");

-- CreateIndex
CREATE INDEX "EmailDeliveryLog_status_createdAt_idx" ON "EmailDeliveryLog"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailNotification" ADD CONSTRAINT "EmailNotification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailNotification" ADD CONSTRAINT "EmailNotification_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "EmailTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailQueue" ADD CONSTRAINT "EmailQueue_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "EmailNotification"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailDeliveryLog" ADD CONSTRAINT "EmailDeliveryLog_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "EmailNotification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
