import crypto from 'node:crypto';
import type {
  EmailDeliveryAttemptStatus,
  EmailNotificationCategory,
  EmailNotificationStatus,
  EmailQueueStatus,
  Prisma,
} from '@prisma/client';
import { prisma as defaultPrisma } from '../config/database.js';
import {
  env,
  DESIGNATED_OFFICIAL_EMAIL_FROM,
  DESIGNATED_OFFICIAL_SENDER_NAME,
} from '../config/env.js';
import {
  EMAIL_TEMPLATE_DEFINITIONS,
  EmailTemplateCode,
  isAllowedTemplateCode,
} from './gas-signing.js';
import { GasEmailProvider, GasDispatchResponse, GasHealthResponse } from './gas-email.provider.js';
import { GmailOAuthEmailProvider } from './gmail-oauth.provider.js';
import {
  EmailProvider,
  DisabledEmailProvider,
  ConsoleEmailProvider,
  MockEmailProvider,
  emailProvider as defaultEmailProvider,
} from './email.provider.js';
import { logAuditEvent } from '../utils/audit.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/errors.js';
import {
  standaloneEmailServiceClient,
  StandaloneEmailDispatchInput,
} from './email-service-client.js';

const STANDALONE_RELAY_TEMPLATES = new Set<string>([
  'VERIFICATION_CODE',
  'VERIFY_EMAIL',
  'PASSWORD_RESET',
  'PASSWORD_RESET_SUCCESS',
  'SECURITY_ALERT',
  'TEACHER_APPLICATION_SUBMITTED',
  'TEACHER_REVIEW_RESULT',
  'ADMIN_NOTIFICATION',
  'SYSTEM_ANNOUNCEMENT',
  'EXAM_PRACTICAL_REMINDER',
  'LEARNING_TASK',
]);

const SENSITIVE_KEY_PATTERN =
  /token|password|secret|authorization|cookie|verifyurl|reseturl|actionurl|actionpath|webhook|verificationcode|otpcode|rawcode/i;

const RETRY_BACKOFF_MINUTES = [1, 5, 15] as const;
const QUOTA_DEFER_MS = 6 * 60 * 60 * 1000; // 6 hours
const STALE_LOCK_MS = 5 * 60 * 1000; // 5 minutes stale worker lock recovery
const NON_RETRYABLE_ONE_TIME_CATEGORIES: readonly EmailNotificationCategory[] = [
  'EMAIL_VERIFICATION',
  'PASSWORD_RESET',
];

export const MANDATORY_NOTIFICATION_CATEGORIES: readonly EmailNotificationCategory[] = [
  'EMAIL_VERIFICATION',
  'PASSWORD_RESET',
  'SECURITY_ALERT',
  'TEACHER_REVIEW',
];

export function maskEmailAddress(email: string): string {
  const trimmed = (email || '').trim().toLowerCase();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (local.length <= 2) {
    return `${local[0] || '*'}***@${domain}`;
  }
  return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
}

export function isValidRecipientEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (trimmed.length === 0 || trimmed.length > 254) return false;
  if (/[\r\n,;\s]/.test(trimmed)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/**
 * Strips any sensitive fields (tokens, passwords, secrets, action paths/URLs)
 * before storing payloadJson into PostgreSQL.
 */
export function sanitizeNotificationPayload(
  payload: Record<string, unknown>
): Record<string, string | number | boolean | null> {
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(payload || {})) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      continue;
    }
    if (value === null || value === undefined) {
      clean[key] = null;
    } else if (typeof value === 'string') {
      clean[key] = value.replace(/[\r\n]+/g, ' ').trim().slice(0, 500);
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      clean[key] = value;
    } else {
      clean[key] = JSON.stringify(value).slice(0, 300);
    }
  }
  return clean;
}

export function computeNextRetryDate(attemptNumber: number, baseMs: number = Date.now()): Date {
  const idx = Math.min(Math.max(attemptNumber - 1, 0), RETRY_BACKOFF_MINUTES.length - 1);
  return new Date(baseMs + RETRY_BACKOFF_MINUTES[idx] * 60 * 1000);
}

/**
 * Generates an attempt-scoped delivery jobId for external GAS/Gmail dispatch so that:
 * - Replaying the exact same HTTP request (same attemptJobId + nonce) is ALWAYS blocked by Replay Protection.
 * - Legitimate backend backoff retries (attemptNumber 2, 3, ...) use a distinct attemptJobId and fresh nonce.
 */
export function buildAttemptJobId(baseJobId: string, attemptNumber: number): string {
  const safeBase = String(baseJobId || '').trim().slice(0, 110);
  const safeAttempt = Math.max(1, Math.floor(attemptNumber));
  return `${safeBase}:a${safeAttempt}`;
}

function isMissingEmailTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code;
  const msg = (err as { message?: string }).message || '';
  return code === 'P2021' || code === '42P01' || /does not exist/i.test(msg);
}

export interface EnqueueNotificationInput {
  userId?: string | null;
  recipientEmail: string;
  templateCode: EmailTemplateCode;
  subject?: string;
  /** Safe metadata persisted into EmailNotification.payloadJson (tokens stripped). */
  persistedPayload?: Record<string, unknown>;
  /** Ephemeral in-memory variables (e.g. actionPath with one-time token) — NEVER written to DB. */
  ephemeralVariables?: Record<string, string | number | boolean>;
  referenceType?: string;
  referenceId?: string;
  dedupeKey: string;
  dispatchNow?: boolean;
}

export interface EnqueueNotificationResult {
  notificationId: string;
  jobId?: string;
  attemptJobId?: string;
  idempotentHit: boolean;
  status: EmailNotificationStatus;
  attemptStatus?: EmailDeliveryAttemptStatus;
  suppressedReason?: string | null;
}

export interface NotificationPreferenceView {
  emailAnnouncement: boolean;
  emailExamReminder: boolean;
  emailPracticalReminder: boolean;
  emailLearningTask: boolean;
  emailTeacherNotice: boolean;
  isGloballyMuted: boolean;
  updatedAt: string | null;
  mandatoryCategories: readonly EmailNotificationCategory[];
}

export class PersistentEmailService {
  private prismaClient: typeof defaultPrisma;
  private provider: EmailProvider;
  private dailySoftLimit: number;
  private mandatoryReserve: number;
  private emailEnvironmentOverride?: string;
  private testRecipientAllowlistOverride?: string;
  private hasCustomProviderOverride: boolean;
  private dueQueueSweepInFlight = false;

  constructor(deps?: {
    prisma?: typeof defaultPrisma;
    provider?: EmailProvider;
    dailySoftLimit?: number;
    mandatoryReserve?: number;
    emailEnvironment?: string;
    testRecipientAllowlist?: string;
  }) {
    this.prismaClient = deps?.prisma ?? defaultPrisma;
    this.provider = deps?.provider ?? defaultEmailProvider;
    this.hasCustomProviderOverride = Boolean(deps?.provider);
    this.dailySoftLimit = deps?.dailySoftLimit ?? env.EMAIL_DAILY_SOFT_LIMIT;
    this.mandatoryReserve = deps?.mandatoryReserve ?? env.EMAIL_MANDATORY_RESERVE;
    this.emailEnvironmentOverride = deps?.emailEnvironment;
    this.testRecipientAllowlistOverride = deps?.testRecipientAllowlist;
  }

  private getEffectiveEmailEnvironment(): string | undefined {
    const explicit = (this.emailEnvironmentOverride ?? env.GAS_ENVIRONMENT ?? '').trim().toLowerCase();
    if (explicit) return explicit;
    if (this.provider instanceof GasEmailProvider) {
      return this.provider.getEnvironment();
    }
    return undefined;
  }

  private isStagingEmailEnvironment(): boolean {
    return (
      this.getEffectiveEmailEnvironment() === 'staging' ||
      Boolean(env.STAGING_SUPABASE_PROJECT_REF)
    );
  }

  private getConfiguredTestRecipientAllowlist(): string[] {
    const raw =
      this.testRecipientAllowlistOverride !== undefined
        ? this.testRecipientAllowlistOverride
        : env.EMAIL_TEST_RECIPIENT_ALLOWLIST || '';
    return raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => isValidRecipientEmail(s));
  }

  public setProvider(provider: EmailProvider): void {
    this.provider = provider;
    this.hasCustomProviderOverride = true;
  }

  public getProviderName(): string {
    if (!this.hasCustomProviderOverride && standaloneEmailServiceClient.isConfigured()) {
      return 'GAS_GMAIL';
    }
    if (this.provider instanceof GasEmailProvider) return 'GAS_GMAIL';
    if (this.provider instanceof GmailOAuthEmailProvider) return 'GMAIL_OAUTH';
    if (this.provider instanceof MockEmailProvider) return 'MOCK';
    if (this.provider instanceof ConsoleEmailProvider) return 'CONSOLE';
    if (this.provider instanceof DisabledEmailProvider) return 'DISABLED';
    return 'CUSTOM';
  }

  private isExternalTemplateProvider(): boolean {
    return (
      (!this.hasCustomProviderOverride && standaloneEmailServiceClient.isConfigured()) ||
      this.provider instanceof GasEmailProvider ||
      this.provider instanceof GmailOAuthEmailProvider
    );
  }

  /**
   * Non-blocking safe wrapper for business hooks (register, forgot-password, teacher review, announcements).
   * Never crashes core API flows if Email Phase 2 migration is not yet applied or GAS is temporarily unavailable.
   */
  public async notifySafely(input: EnqueueNotificationInput): Promise<EnqueueNotificationResult | null> {
    if (typeof (this.prismaClient as any)?.emailNotification?.findUnique !== 'function') {
      return null;
    }
    try {
      return await this.enqueueAndDispatch(input);
    } catch (err) {
      if (isMissingEmailTableError(err)) {
        console.warn('[CTK-EMAIL-01] Email tables not yet migrated; skipping persistent notification.');
        return null;
      }
      const msg = err instanceof Error ? err.message : 'Unknown error';
      console.error(`[CTK-EMAIL-01] Notification dispatch error (${input.templateCode}): ${msg.slice(0, 200)}`);
      return null;
    }
  }

  /**
   * Checks whether an optional notification is permitted by the user's NotificationPreference.
   * Mandatory categories ALWAYS bypass opt-out and global mute.
   */
  public async evaluatePreferenceGate(
    userId: string | null | undefined,
    category: EmailNotificationCategory,
    isMandatory: boolean
  ): Promise<{ allowed: boolean; reason?: string }> {
    if (isMandatory || MANDATORY_NOTIFICATION_CATEGORIES.includes(category)) {
      return { allowed: true };
    }
    if (!userId) {
      return { allowed: true };
    }

    const pref = await this.prismaClient.notificationPreference.findUnique({
      where: { userId },
    });

    if (!pref) {
      return { allowed: true };
    }

    if (pref.isGloballyMuted) {
      return { allowed: false, reason: 'USER_GLOBALLY_MUTED' };
    }

    switch (category) {
      case 'SYSTEM_ANNOUNCEMENT':
        return pref.emailAnnouncement
          ? { allowed: true }
          : { allowed: false, reason: 'USER_OPTED_OUT_ANNOUNCEMENT' };
      case 'EXAM_REMINDER':
        return pref.emailExamReminder
          ? { allowed: true }
          : { allowed: false, reason: 'USER_OPTED_OUT_EXAM_REMINDER' };
      case 'PRACTICAL_REMINDER':
        return pref.emailPracticalReminder
          ? { allowed: true }
          : { allowed: false, reason: 'USER_OPTED_OUT_PRACTICAL_REMINDER' };
      case 'LEARNING_TASK':
        return pref.emailLearningTask
          ? { allowed: true }
          : { allowed: false, reason: 'USER_OPTED_OUT_LEARNING_TASK' };
      default:
        return { allowed: true };
    }
  }

  /**
   * Evaluates daily Gmail quota protection using recent EmailDeliveryLog telemetry.
   */
  public async checkDailyQuotaReserve(isMandatory: boolean): Promise<{
    allowed: boolean;
    reason?: string;
    latestRemainingQuota: number | null;
    sentToday: number;
  }> {
    const startOfUtcDay = new Date();
    startOfUtcDay.setUTCHours(0, 0, 0, 0);

    const [sentToday, latestQuotaLog] = await Promise.all([
      this.prismaClient.emailDeliveryLog.count({
        where: {
          status: 'ACCEPTED_BY_GAS',
          createdAt: { gte: startOfUtcDay },
        },
      }),
      this.prismaClient.emailDeliveryLog.findFirst({
        where: {
          remainingDailyQuota: { not: null },
          createdAt: { gte: startOfUtcDay },
        },
        orderBy: { createdAt: 'desc' },
        select: { remainingDailyQuota: true },
      }),
    ]);

    const latestRemainingQuota = latestQuotaLog?.remainingDailyQuota ?? null;

    if (latestRemainingQuota !== null && latestRemainingQuota <= 0) {
      return { allowed: false, reason: 'QUOTA_EXCEEDED', latestRemainingQuota, sentToday };
    }

    if (!isMandatory) {
      if (latestRemainingQuota !== null && latestRemainingQuota <= this.mandatoryReserve) {
        return { allowed: false, reason: 'QUOTA_RESERVED_FOR_MANDATORY', latestRemainingQuota, sentToday };
      }
      if (sentToday >= this.dailySoftLimit) {
        return { allowed: false, reason: 'DAILY_SOFT_LIMIT_REACHED', latestRemainingQuota, sentToday };
      }
    }

    return { allowed: true, latestRemainingQuota, sentToday };
  }

  /**
   * Core idempotent enqueue + immediate bounded dispatch pipeline.
   */
  public async enqueueAndDispatch(input: EnqueueNotificationInput): Promise<EnqueueNotificationResult> {
    if (!isAllowedTemplateCode(input.templateCode)) {
      throw new BadRequestError('不支援的郵件樣板代碼', 'INVALID_EMAIL_TEMPLATE');
    }

    const recipientEmail = input.recipientEmail.trim().toLowerCase();
    if (!isValidRecipientEmail(recipientEmail)) {
      throw new BadRequestError('收件人電子郵件格式不正確', 'INVALID_RECIPIENT_EMAIL');
    }

    const templateDef = EMAIL_TEMPLATE_DEFINITIONS[input.templateCode];
    const dbTemplate = await this.prismaClient.emailTemplate
      .findUnique({ where: { code: input.templateCode } })
      .catch(() => null);
    const subject = (input.subject || dbTemplate?.subjectTemplate || templateDef.subjectTemplate)
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 200);
    const recipientMasked = maskEmailAddress(recipientEmail);
    const safePayload = sanitizeNotificationPayload(input.persistedPayload || {});

    // 1. Idempotency check by dedupeKey
    const existing = await this.prismaClient.emailNotification.findUnique({
      where: { dedupeKey: input.dedupeKey },
      include: { queueItem: true },
    });

    if (existing) {
      return {
        notificationId: existing.id,
        jobId: existing.queueItem?.jobId,
        idempotentHit: true,
        status: existing.status,
        suppressedReason: existing.suppressedReason,
      };
    }

    // 1.5 Staging / controlled test recipient allowlist guard (Fail-Closed in Staging, defense-in-depth alongside GAS)
    const configuredAllowlist = this.getConfiguredTestRecipientAllowlist();
    const isStagingEnv = this.isStagingEmailEnvironment();

    if (isStagingEnv && configuredAllowlist.length === 0) {
      const suppressed = await this.prismaClient.emailNotification.create({
        data: {
          userId: input.userId || null,
          templateId: null,
          templateCode: input.templateCode,
          category: templateDef.category,
          isMandatory: templateDef.isMandatory,
          recipientEmail,
          recipientMasked,
          subject,
          payloadJson: safePayload as Prisma.InputJsonValue,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          dedupeKey: input.dedupeKey,
          status: 'SUPPRESSED',
          suppressedReason: 'STAGING_ALLOWLIST_REQUIRED',
        },
      });

      await this.appendDeliveryLog({
        notificationId: suppressed.id,
        jobId: crypto.randomUUID(),
        provider: this.getProviderName(),
        attemptNumber: 1,
        status: 'SUPPRESSED',
        errorCode: 'STAGING_ALLOWLIST_REQUIRED',
        errorMessage: 'Staging EMAIL_TEST_RECIPIENT_ALLOWLIST is empty; delivery blocked (fail-closed).',
      });

      return {
        notificationId: suppressed.id,
        idempotentHit: false,
        status: 'SUPPRESSED',
        attemptStatus: 'SUPPRESSED',
        suppressedReason: 'STAGING_ALLOWLIST_REQUIRED',
      };
    }

    if (configuredAllowlist.length > 0 && !configuredAllowlist.includes(recipientEmail)) {
      const suppressed = await this.prismaClient.emailNotification.create({
        data: {
          userId: input.userId || null,
          templateId: null,
          templateCode: input.templateCode,
          category: templateDef.category,
          isMandatory: templateDef.isMandatory,
          recipientEmail,
          recipientMasked,
          subject,
          payloadJson: safePayload as Prisma.InputJsonValue,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          dedupeKey: input.dedupeKey,
          status: 'SUPPRESSED',
          suppressedReason: 'RECIPIENT_NOT_IN_TEST_ALLOWLIST',
        },
      });

      await this.appendDeliveryLog({
        notificationId: suppressed.id,
        jobId: crypto.randomUUID(),
        provider: this.getProviderName(),
        attemptNumber: 1,
        status: 'SUPPRESSED',
        errorCode: 'RECIPIENT_NOT_IN_TEST_ALLOWLIST',
        errorMessage: 'Suppressed by backend EMAIL_TEST_RECIPIENT_ALLOWLIST Staging guard.',
      });

      return {
        notificationId: suppressed.id,
        idempotentHit: false,
        status: 'SUPPRESSED',
        attemptStatus: 'SUPPRESSED',
        suppressedReason: 'RECIPIENT_NOT_IN_TEST_ALLOWLIST',
      };
    }

    // 2. Preference gate (mandatory categories always pass)
    const prefCheck = await this.evaluatePreferenceGate(
      input.userId,
      templateDef.category,
      templateDef.isMandatory
    );

    if (dbTemplate && !dbTemplate.isActive && !templateDef.isMandatory) {
      const suppressed = await this.prismaClient.emailNotification.create({
        data: {
          userId: input.userId || null,
          templateId: dbTemplate.id,
          templateCode: input.templateCode,
          category: templateDef.category,
          isMandatory: templateDef.isMandatory,
          recipientEmail,
          recipientMasked,
          subject,
          payloadJson: safePayload as Prisma.InputJsonValue,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          dedupeKey: input.dedupeKey,
          status: 'SUPPRESSED',
          suppressedReason: 'TEMPLATE_DISABLED',
        },
      });

      await this.appendDeliveryLog({
        notificationId: suppressed.id,
        jobId: crypto.randomUUID(),
        provider: this.getProviderName(),
        attemptNumber: 1,
        status: 'SUPPRESSED',
        errorCode: 'TEMPLATE_DISABLED',
        errorMessage: 'Optional email template is disabled by administrator.',
      });

      return {
        notificationId: suppressed.id,
        idempotentHit: false,
        status: 'SUPPRESSED',
        attemptStatus: 'SUPPRESSED',
        suppressedReason: 'TEMPLATE_DISABLED',
      };
    }

    if (!prefCheck.allowed) {
      const suppressed = await this.prismaClient.emailNotification.create({
        data: {
          userId: input.userId || null,
          templateId: dbTemplate?.id ?? null,
          templateCode: input.templateCode,
          category: templateDef.category,
          isMandatory: templateDef.isMandatory,
          recipientEmail,
          recipientMasked,
          subject,
          payloadJson: safePayload as Prisma.InputJsonValue,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          dedupeKey: input.dedupeKey,
          status: 'SUPPRESSED',
          suppressedReason: prefCheck.reason || 'USER_OPTED_OUT',
        },
      });

      await this.appendDeliveryLog({
        notificationId: suppressed.id,
        jobId: crypto.randomUUID(),
        provider: this.getProviderName(),
        attemptNumber: 1,
        status: 'SUPPRESSED',
        errorCode: prefCheck.reason || 'USER_OPTED_OUT',
        errorMessage: 'Suppressed according to user notification preference.',
      });

      return {
        notificationId: suppressed.id,
        idempotentHit: false,
        status: 'SUPPRESSED',
        attemptStatus: 'SUPPRESSED',
        suppressedReason: prefCheck.reason,
      };
    }

    // 3. Create durable EmailNotification + EmailQueue atomically
    const jobId = crypto.randomUUID();
    const created = await this.prismaClient.emailNotification.create({
      data: {
        userId: input.userId || null,
        templateId: dbTemplate?.id ?? null,
        templateCode: input.templateCode,
        category: templateDef.category,
        isMandatory: templateDef.isMandatory,
        recipientEmail,
        recipientMasked,
        subject,
        payloadJson: safePayload as Prisma.InputJsonValue,
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        dedupeKey: input.dedupeKey,
        status: 'QUEUED',
        queueItem: {
          create: {
            jobId,
            priority: templateDef.priority,
            status: 'QUEUED',
            attempts: 0,
            maxAttempts: NON_RETRYABLE_ONE_TIME_CATEGORIES.includes(templateDef.category) ? 1 : 3,
            nextRetryAt: new Date(),
          },
        },
      },
      include: { queueItem: true },
    });

    if (input.dispatchNow === false || !created.queueItem) {
      return {
        notificationId: created.id,
        jobId,
        idempotentHit: false,
        status: 'QUEUED',
      };
    }

    // 4. Dispatch immediately with ephemeral in-memory variables (never saved to DB)
    const mergedVariables: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(safePayload)) {
      if (v !== null) mergedVariables[k] = v;
    }
    if (input.ephemeralVariables) {
      for (const [k, v] of Object.entries(input.ephemeralVariables)) {
        mergedVariables[k] = v;
      }
    }

    return this.dispatchQueueRecord({
      notification: created,
      queueItem: created.queueItem,
      variables: mergedVariables,
    });
  }

  private async dispatchQueueRecord(params: {
    notification: {
      id: string;
      templateCode: string;
      category: EmailNotificationCategory;
      isMandatory: boolean;
      recipientEmail: string;
      subject: string;
      payloadJson: Prisma.JsonValue;
    };
    queueItem: {
      id: string;
      jobId: string;
      attempts: number;
      maxAttempts: number;
    };
    variables: Record<string, string | number | boolean>;
  }): Promise<EnqueueNotificationResult> {
    const { notification, queueItem, variables } = params;
    const attemptNumber = queueItem.attempts + 1;
    const providerName = this.getProviderName();

    // Quota reserve guard before hitting external Gmail/GAS provider
    if (this.isExternalTemplateProvider()) {
      const quotaCheck = await this.checkDailyQuotaReserve(notification.isMandatory);
      if (!quotaCheck.allowed) {
        const nextRetryAt = new Date(Date.now() + QUOTA_DEFER_MS);
        const canRetry = !NON_RETRYABLE_ONE_TIME_CATEGORIES.includes(notification.category);
        const nextQueueStatus: EmailQueueStatus = canRetry ? 'RETRYING' : 'DEAD_LETTER';
        const nextNotifStatus: EmailNotificationStatus = canRetry ? 'QUEUED' : 'FAILED';

        await this.prismaClient.emailQueue.update({
          where: { id: queueItem.id },
          data: {
            status: nextQueueStatus,
            attempts: attemptNumber,
            nextRetryAt,
            lockedAt: null,
            lockedBy: null,
            lastErrorCode: quotaCheck.reason,
            lastError: 'Deferred by daily Gmail quota protection.',
          },
        });

        await this.prismaClient.emailNotification.update({
          where: { id: notification.id },
          data: { status: nextNotifStatus },
        });

        await this.appendDeliveryLog({
          notificationId: notification.id,
          queueId: queueItem.id,
          jobId: queueItem.jobId,
          provider: providerName,
          attemptNumber,
          status: 'QUOTA_EXCEEDED',
          remainingDailyQuota: quotaCheck.latestRemainingQuota,
          errorCode: quotaCheck.reason,
          errorMessage: 'Deferred by daily Gmail quota reserve policy.',
        });

        return {
          notificationId: notification.id,
          jobId: queueItem.jobId,
          idempotentHit: false,
          status: nextNotifStatus,
          attemptStatus: 'QUOTA_EXCEEDED',
        };
      }
    }

    // Lock queue item
    await this.prismaClient.emailQueue.update({
      where: { id: queueItem.id },
      data: {
        status: 'LOCKED',
        lockedAt: new Date(),
        lockedBy: `pid-${process.pid}`,
      },
    });

    await this.prismaClient.emailNotification.update({
      where: { id: notification.id },
      data: { status: 'SENDING' },
    });

    // Dispatch via standalone EMAIL SERVICE when configured (unified relay for all 6 notification categories)
    if (
      !this.hasCustomProviderOverride &&
      standaloneEmailServiceClient.isConfigured() &&
      STANDALONE_RELAY_TEMPLATES.has(notification.templateCode)
    ) {
      const attemptJobId = buildAttemptJobId(queueItem.jobId, attemptNumber);
      const relayRes = await standaloneEmailServiceClient.dispatchTemplate({
        userId: (notification as { userId?: string | null }).userId ?? null,
        recipientEmail: notification.recipientEmail,
        templateCode: notification.templateCode as StandaloneEmailDispatchInput['templateCode'],
        subject: notification.subject,
        isMandatory: notification.isMandatory,
        dedupeKey: `ctk_pes:${attemptJobId}`,
        variables,
      });

      const gasMappedStatus: GasDispatchResponse['status'] =
        relayRes.status === 'ACCEPTED_BY_GAS'
          ? 'ACCEPTED_BY_GAS'
          : relayRes.status === 'QUOTA_EXCEEDED'
            ? 'QUOTA_EXCEEDED'
            : relayRes.status === 'REJECTED_SIGNATURE'
              ? 'REJECTED_SIGNATURE'
              : relayRes.retryable
                ? 'RETRY_SCHEDULED'
                : 'FAILED';

      return this.finalizeGasResult(notification, queueItem, attemptNumber, attemptJobId, {
        ok: relayRes.ok,
        status: gasMappedStatus,
        jobId: attemptJobId,
        executionId: relayRes.executionId,
        httpStatus: relayRes.httpStatus,
        remainingDailyQuota: relayRes.remainingDailyQuota ?? null,
        latencyMs: relayRes.latencyMs ?? 0,
        errorCode: relayRes.errorCode ?? undefined,
        errorMessage: relayRes.message,
        retryable: Boolean(relayRes.retryable),
      });
    }

    // Dispatch via active provider
    if (this.provider instanceof DisabledEmailProvider) {
      await this.prismaClient.emailQueue.update({
        where: { id: queueItem.id },
        data: {
          status: 'COMPLETED',
          attempts: attemptNumber,
          lockedAt: null,
          lockedBy: null,
          lastErrorCode: 'EMAIL_PROVIDER_DISABLED',
          lastError: 'Email provider is currently disabled.',
        },
      });
      await this.prismaClient.emailNotification.update({
        where: { id: notification.id },
        data: { status: 'FAILED' },
      });
      await this.appendDeliveryLog({
        notificationId: notification.id,
        queueId: queueItem.id,
        jobId: queueItem.jobId,
        provider: 'DISABLED',
        attemptNumber,
        status: 'DISABLED',
        errorCode: 'EMAIL_PROVIDER_DISABLED',
        errorMessage: 'Email delivery is disabled in current environment.',
      });
      return {
        notificationId: notification.id,
        jobId: queueItem.jobId,
        idempotentHit: false,
        status: 'FAILED',
        attemptStatus: 'DISABLED',
      };
    }

    if (this.provider instanceof GasEmailProvider || this.provider instanceof GmailOAuthEmailProvider) {
      const attemptJobId = buildAttemptJobId(queueItem.jobId, attemptNumber);
      const response = await this.provider.sendTemplate({
        jobId: attemptJobId,
        to: notification.recipientEmail,
        templateCode: notification.templateCode as EmailTemplateCode,
        isMandatory: notification.isMandatory,
        category: notification.category,
        subject: notification.subject,
        variables,
      });

      return this.finalizeGasResult(notification, queueItem, attemptNumber, attemptJobId, response);
    }

    // Mock / Console local providers (zero external HTTP calls)
    const start = Date.now();
    try {
      let accepted = true;
      if (this.provider instanceof MockEmailProvider) {
        if (notification.category === 'PASSWORD_RESET') {
          accepted = await this.provider.sendPasswordResetEmail(notification.recipientEmail, '[REDACTED_IN_MOCK]');
        } else {
          accepted = await this.provider.sendVerificationEmail(notification.recipientEmail, '[REDACTED_IN_MOCK]');
        }
      }

      if (!accepted) {
        const attemptJobId = buildAttemptJobId(queueItem.jobId, attemptNumber);
        return this.finalizeGasResult(notification, queueItem, attemptNumber, attemptJobId, {
          ok: false,
          status: 'RETRY_SCHEDULED',
          jobId: attemptJobId,
          latencyMs: Date.now() - start,
          errorCode: 'MOCK_PROVIDER_REJECTED',
          errorMessage: 'Mock provider returned false.',
          retryable: true,
        });
      }

      await this.prismaClient.emailQueue.update({
        where: { id: queueItem.id },
        data: {
          status: 'COMPLETED',
          attempts: attemptNumber,
          lockedAt: null,
          lockedBy: null,
          lastErrorCode: null,
          lastError: null,
        },
      });

      await this.prismaClient.emailNotification.update({
        where: { id: notification.id },
        data: {
          status: 'SENT_TO_GAS',
          sentAt: new Date(),
        },
      });

      const attemptJobId = buildAttemptJobId(queueItem.jobId, attemptNumber);
      await this.appendDeliveryLog({
        notificationId: notification.id,
        queueId: queueItem.id,
        jobId: attemptJobId,
        provider: providerName,
        attemptNumber,
        status: 'MOCKED',
        gasExecutionId: `mock_${queueItem.jobId.slice(0, 8)}`,
        latencyMs: Date.now() - start,
      });

      return {
        notificationId: notification.id,
        jobId: queueItem.jobId,
        attemptJobId,
        idempotentHit: false,
        status: 'SENT_TO_GAS',
        attemptStatus: 'MOCKED',
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message.slice(0, 400) : 'Local provider send error';
      const attemptJobId = buildAttemptJobId(queueItem.jobId, attemptNumber);
      return this.finalizeGasResult(notification, queueItem, attemptNumber, attemptJobId, {
        ok: false,
        status: 'RETRY_SCHEDULED',
        jobId: attemptJobId,
        latencyMs: Date.now() - start,
        errorCode: 'PROVIDER_ERROR',
        errorMessage: errMsg,
        retryable: true,
      });
    }
  }

  private async finalizeGasResult(
    notification: {
      id: string;
      category: EmailNotificationCategory;
    },
    queueItem: {
      id: string;
      jobId: string;
      maxAttempts: number;
    },
    attemptNumber: number,
    attemptJobId: string,
    res: GasDispatchResponse
  ): Promise<EnqueueNotificationResult> {
    const providerName = this.getProviderName();

    if (res.ok) {
      await this.prismaClient.emailQueue.update({
        where: { id: queueItem.id },
        data: {
          status: 'COMPLETED',
          attempts: attemptNumber,
          lockedAt: null,
          lockedBy: null,
          lastErrorCode: null,
          lastError: null,
        },
      });

      await this.prismaClient.emailNotification.update({
        where: { id: notification.id },
        data: {
          status: 'SENT_TO_GAS',
          sentAt: new Date(),
        },
      });

      await this.appendDeliveryLog({
        notificationId: notification.id,
        queueId: queueItem.id,
        jobId: attemptJobId,
        provider: providerName,
        attemptNumber,
        status: 'ACCEPTED_BY_GAS',
        gasExecutionId: res.executionId,
        httpStatus: res.httpStatus,
        remainingDailyQuota: res.remainingDailyQuota ?? null,
        latencyMs: res.latencyMs,
      });

      return {
        notificationId: notification.id,
        jobId: queueItem.jobId,
        attemptJobId,
        idempotentHit: false,
        status: 'SENT_TO_GAS',
        attemptStatus: 'ACCEPTED_BY_GAS',
      };
    }

    const canRetryCategory = !NON_RETRYABLE_ONE_TIME_CATEGORIES.includes(notification.category);
    const shouldRetry = res.retryable && canRetryCategory && attemptNumber < queueItem.maxAttempts;

    const nextQueueStatus: EmailQueueStatus = shouldRetry ? 'RETRYING' : 'DEAD_LETTER';
    const nextNotificationStatus: EmailNotificationStatus = shouldRetry
      ? 'QUEUED'
      : attemptNumber >= queueItem.maxAttempts && res.retryable
        ? 'DEAD_LETTER'
        : 'FAILED';

    const nextRetryAt =
      res.errorCode === 'QUOTA_RESERVED_DEFERRED' || res.errorCode === 'QUOTA_EXCEEDED'
        ? new Date(Date.now() + QUOTA_DEFER_MS)
        : computeNextRetryDate(attemptNumber);

    await this.prismaClient.emailQueue.update({
      where: { id: queueItem.id },
      data: {
        status: nextQueueStatus,
        attempts: attemptNumber,
        nextRetryAt,
        lockedAt: null,
        lockedBy: null,
        lastErrorCode: res.errorCode || 'DELIVERY_FAILED',
        lastError: (res.errorMessage || 'Email delivery failed').slice(0, 500),
      },
    });

    await this.prismaClient.emailNotification.update({
      where: { id: notification.id },
      data: { status: nextNotificationStatus },
    });

    const attemptStatus: EmailDeliveryAttemptStatus =
      res.status === 'REJECTED_SIGNATURE'
        ? 'REJECTED_SIGNATURE'
        : res.status === 'QUOTA_EXCEEDED'
          ? 'QUOTA_EXCEEDED'
          : shouldRetry
            ? 'RETRY_SCHEDULED'
            : 'FAILED';

    await this.appendDeliveryLog({
      notificationId: notification.id,
      queueId: queueItem.id,
      jobId: attemptJobId,
      provider: providerName,
      attemptNumber,
      status: attemptStatus,
      httpStatus: res.httpStatus,
      remainingDailyQuota: res.remainingDailyQuota ?? null,
      latencyMs: res.latencyMs,
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
    });

    return {
      notificationId: notification.id,
      jobId: queueItem.jobId,
      attemptJobId,
      idempotentHit: false,
      status: nextNotificationStatus,
      attemptStatus,
    };
  }

  /**
   * Append-Only INSERT into EmailDeliveryLog (never updates or deletes).
   */
  private async appendDeliveryLog(entry: {
    notificationId: string;
    queueId?: string | null;
    jobId: string;
    provider: string;
    attemptNumber: number;
    status: EmailDeliveryAttemptStatus;
    gasExecutionId?: string;
    httpStatus?: number;
    remainingDailyQuota?: number | null;
    latencyMs?: number;
    errorCode?: string;
    errorMessage?: string;
  }): Promise<void> {
    await this.prismaClient.emailDeliveryLog.create({
      data: {
        notificationId: entry.notificationId,
        queueId: entry.queueId ?? null,
        jobId: entry.jobId,
        provider: entry.provider,
        attemptNumber: entry.attemptNumber,
        status: entry.status,
        gasExecutionId: entry.gasExecutionId ?? null,
        httpStatus: entry.httpStatus ?? null,
        remainingDailyQuota: entry.remainingDailyQuota ?? null,
        latencyMs: entry.latencyMs ?? null,
        errorCode: entry.errorCode ?? null,
        errorMessage: entry.errorMessage ? entry.errorMessage.slice(0, 500) : null,
      },
    });
  }

  /**
   * Reclaims stale LOCKED queue entries whose worker crashed or timed out (older than 5 minutes).
   */
  public async recoverStaleLocks(nowMs: number = Date.now()): Promise<number> {
    if (typeof (this.prismaClient as any)?.emailQueue?.findMany !== 'function') {
      return 0;
    }
    const staleBefore = new Date(nowMs - STALE_LOCK_MS);
    const staleItems = await this.prismaClient.emailQueue.findMany({
      where: {
        status: 'LOCKED',
        lockedAt: { lte: staleBefore },
      },
      take: 25,
      include: { notification: true },
    });

    let recovered = 0;
    for (const item of staleItems) {
      const isOneTime = item.notification
        ? NON_RETRYABLE_ONE_TIME_CATEGORIES.includes(item.notification.category)
        : true;
      const canRetry = !isOneTime && item.attempts < item.maxAttempts;

      await this.prismaClient.emailQueue.update({
        where: { id: item.id },
        data: {
          status: canRetry ? 'RETRYING' : 'DEAD_LETTER',
          lockedAt: null,
          lockedBy: null,
          nextRetryAt: new Date(nowMs),
          lastErrorCode: 'STALE_LOCK_RECOVERED',
          lastError: 'Recovered stale LOCKED queue item after worker timeout/restart.',
        },
      });

      if (item.notification) {
        await this.prismaClient.emailNotification.update({
          where: { id: item.notification.id },
          data: { status: canRetry ? 'QUEUED' : 'DEAD_LETTER' },
        });
      }
      recovered += 1;
    }

    return recovered;
  }

  /**
   * Sweeps due QUEUED / RETRYING non-token jobs (safe for Render Free wake-up recovery).
   * Guarded by an in-process overlap mutex + atomic DB LOCKED claim to avoid duplicate sends.
   */
  public async processDueQueue(limit: number = 10): Promise<{
    processed: number;
    succeeded: number;
    deferredOrFailed: number;
    recoveredLocks: number;
  }> {
    if (this.dueQueueSweepInFlight) {
      return {
        processed: 0,
        succeeded: 0,
        deferredOrFailed: 0,
        recoveredLocks: 0,
      };
    }

    this.dueQueueSweepInFlight = true;
    try {
      const recoveredLocks = await this.recoverStaleLocks();
      const safeLimit = Math.min(Math.max(limit, 1), 25);
      const dueItems = await this.prismaClient.emailQueue.findMany({
        where: {
          status: { in: ['QUEUED', 'RETRYING'] },
          nextRetryAt: { lte: new Date() },
        },
        orderBy: [{ priority: 'asc' }, { nextRetryAt: 'asc' }],
        take: safeLimit,
        include: { notification: true },
      });

      let processed = 0;
      let succeeded = 0;
      let deferredOrFailed = 0;

      for (const item of dueItems) {
        if (!item.notification) continue;
        if (NON_RETRYABLE_ONE_TIME_CATEGORIES.includes(item.notification.category)) {
          await this.prismaClient.emailQueue.update({
            where: { id: item.id },
            data: {
              status: 'DEAD_LETTER',
              lastErrorCode: 'ONE_TIME_TOKEN_NOT_RETRYABLE',
              lastError: 'One-time verification/reset tokens are never persisted or retried.',
            },
          });
          processed += 1;
          deferredOrFailed += 1;
          continue;
        }

        // Atomic cross-worker claim when Prisma updateMany is available
        if (typeof (this.prismaClient.emailQueue as any)?.updateMany === 'function') {
          const claim = await (this.prismaClient.emailQueue as any).updateMany({
            where: {
              id: item.id,
              status: { in: ['QUEUED', 'RETRYING'] },
            },
            data: {
              status: 'LOCKED',
              lockedAt: new Date(),
              lockedBy: `pid-${process.pid}`,
            },
          });
          if (claim && typeof claim.count === 'number' && claim.count === 0) {
            continue;
          }
        }

        const rawPayload =
          item.notification.payloadJson && typeof item.notification.payloadJson === 'object'
            ? (item.notification.payloadJson as Record<string, unknown>)
            : {};
        const variables: Record<string, string | number | boolean> = {};
        for (const [k, v] of Object.entries(rawPayload)) {
          if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
            variables[k] = v;
          }
        }

        const result = await this.dispatchQueueRecord({
          notification: item.notification,
          queueItem: item,
          variables,
        });

        processed += 1;
        if (result.status === 'SENT_TO_GAS') {
          succeeded += 1;
        } else {
          deferredOrFailed += 1;
        }
      }

      return {
        processed,
        succeeded,
        deferredOrFailed,
        recoveredLocks,
      };
    } finally {
      this.dueQueueSweepInFlight = false;
    }
  }

  // ==========================================
  // User Notification Center & Preference APIs
  // ==========================================

  public async getUserPreferences(userId: string): Promise<NotificationPreferenceView> {
    const pref = await this.prismaClient.notificationPreference.findUnique({
      where: { userId },
    });

    return {
      emailAnnouncement: pref?.emailAnnouncement ?? true,
      emailExamReminder: pref?.emailExamReminder ?? true,
      emailPracticalReminder: pref?.emailPracticalReminder ?? true,
      emailLearningTask: pref?.emailLearningTask ?? true,
      emailTeacherNotice: pref?.emailTeacherNotice ?? true,
      isGloballyMuted: pref?.isGloballyMuted ?? false,
      updatedAt: pref?.updatedAt ? pref.updatedAt.toISOString() : null,
      mandatoryCategories: MANDATORY_NOTIFICATION_CATEGORIES,
    };
  }

  public async updateUserPreferences(
    userId: string,
    input: Partial<{
      emailAnnouncement: boolean;
      emailExamReminder: boolean;
      emailPracticalReminder: boolean;
      emailLearningTask: boolean;
      emailTeacherNotice: boolean;
      isGloballyMuted: boolean;
    }>
  ): Promise<NotificationPreferenceView> {
    const updated = await this.prismaClient.notificationPreference.upsert({
      where: { userId },
      create: {
        userId,
        emailAnnouncement: input.emailAnnouncement ?? true,
        emailExamReminder: input.emailExamReminder ?? true,
        emailPracticalReminder: input.emailPracticalReminder ?? true,
        emailLearningTask: input.emailLearningTask ?? true,
        emailTeacherNotice: input.emailTeacherNotice ?? true,
        isGloballyMuted: input.isGloballyMuted ?? false,
      },
      update: {
        ...(input.emailAnnouncement !== undefined ? { emailAnnouncement: input.emailAnnouncement } : {}),
        ...(input.emailExamReminder !== undefined ? { emailExamReminder: input.emailExamReminder } : {}),
        ...(input.emailPracticalReminder !== undefined
          ? { emailPracticalReminder: input.emailPracticalReminder }
          : {}),
        ...(input.emailLearningTask !== undefined ? { emailLearningTask: input.emailLearningTask } : {}),
        ...(input.emailTeacherNotice !== undefined ? { emailTeacherNotice: input.emailTeacherNotice } : {}),
        ...(input.isGloballyMuted !== undefined ? { isGloballyMuted: input.isGloballyMuted } : {}),
      },
    });

    return {
      emailAnnouncement: updated.emailAnnouncement,
      emailExamReminder: updated.emailExamReminder,
      emailPracticalReminder: updated.emailPracticalReminder,
      emailLearningTask: updated.emailLearningTask,
      emailTeacherNotice: updated.emailTeacherNotice,
      isGloballyMuted: updated.isGloballyMuted,
      updatedAt: updated.updatedAt.toISOString(),
      mandatoryCategories: MANDATORY_NOTIFICATION_CATEGORIES,
    };
  }

  public async getUserNotifications(
    userId: string,
    query: { page?: number; limit?: number; category?: EmailNotificationCategory; unreadOnly?: boolean }
  ) {
    const page = Math.max(query.page || 1, 1);
    const limit = Math.min(Math.max(query.limit || 20, 1), 50);
    const skip = (page - 1) * limit;

    const where: Prisma.EmailNotificationWhereInput = {
      userId,
      ...(query.category ? { category: query.category } : {}),
      ...(query.unreadOnly ? { readAt: null } : {}),
    };

    const [items, total, unreadCount, userRecord] = await Promise.all([
      this.prismaClient.emailNotification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          templateCode: true,
          category: true,
          isMandatory: true,
          recipientMasked: true,
          subject: true,
          payloadJson: true,
          referenceType: true,
          referenceId: true,
          status: true,
          suppressedReason: true,
          sentAt: true,
          readAt: true,
          createdAt: true,
        },
      }),
      this.prismaClient.emailNotification.count({ where }),
      this.prismaClient.emailNotification.count({ where: { userId, readAt: null } }),
      this.prismaClient.user.findUnique({
        where: { id: userId },
        select: { emailVerifiedAt: true, email: true },
      }),
    ]);

    return {
      notifications: items.map((item) => ({
        ...item,
        isRead: item.readAt !== null,
      })),
      unreadCount,
      emailVerification: {
        isVerified: Boolean(userRecord?.emailVerifiedAt),
        verifiedAt: userRecord?.emailVerifiedAt ? userRecord.emailVerifiedAt.toISOString() : null,
        emailMasked: userRecord?.email ? maskEmailAddress(userRecord.email) : '***',
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  public async markNotificationRead(userId: string, notificationId: string) {
    const target = await this.prismaClient.emailNotification.findUnique({
      where: { id: notificationId },
      select: { id: true, userId: true, readAt: true },
    });

    if (!target) {
      throw new NotFoundError('找不到指定的通知紀錄', 'NOTIFICATION_NOT_FOUND');
    }

    if (target.userId !== userId) {
      throw new ForbiddenError('您無權操作他人的通知紀錄', 'FORBIDDEN_NOTIFICATION_ACCESS');
    }

    const now = target.readAt ?? new Date();
    if (!target.readAt) {
      await this.prismaClient.emailNotification.update({
        where: { id: notificationId },
        data: { readAt: now },
      });
    }

    const unreadCount = await this.prismaClient.emailNotification.count({
      where: { userId, readAt: null },
    });

    return { id: notificationId, readAt: now.toISOString(), unreadCount };
  }

  public async markAllNotificationsRead(userId: string) {
    const now = new Date();
    const res = await this.prismaClient.emailNotification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: now },
    });

    return { updatedCount: res.count, unreadCount: 0 };
  }

  // ==========================================
  // Admin Email Operations & Monitoring APIs
  // ==========================================

  public async getAdminEmailStatus(includeGasHealth: boolean = false) {
    const startOfUtcDay = new Date();
    startOfUtcDay.setUTCHours(0, 0, 0, 0);

    const [queueQueued, queueLocked, queueRetrying, queueDeadLetter, sentToday, failedToday, latestQuotaLog] =
      await Promise.all([
        this.prismaClient.emailQueue.count({ where: { status: 'QUEUED' } }),
        this.prismaClient.emailQueue.count({ where: { status: 'LOCKED' } }),
        this.prismaClient.emailQueue.count({ where: { status: 'RETRYING' } }),
        this.prismaClient.emailQueue.count({ where: { status: 'DEAD_LETTER' } }),
        this.prismaClient.emailDeliveryLog.count({
          where: { status: 'ACCEPTED_BY_GAS', createdAt: { gte: startOfUtcDay } },
        }),
        this.prismaClient.emailDeliveryLog.count({
          where: {
            status: { in: ['FAILED', 'REJECTED_SIGNATURE', 'QUOTA_EXCEEDED'] },
            createdAt: { gte: startOfUtcDay },
          },
        }),
        this.prismaClient.emailDeliveryLog.findFirst({
          where: { remainingDailyQuota: { not: null } },
          orderBy: { createdAt: 'desc' },
          select: { remainingDailyQuota: true, createdAt: true },
        }),
      ]);

    let gasHealth: GasHealthResponse | null = null;
    if (
      includeGasHealth &&
      (this.provider instanceof GasEmailProvider || this.provider instanceof GmailOAuthEmailProvider)
    ) {
      gasHealth = await this.provider.checkHealth();
    }

    return {
      provider: this.getProviderName(),
      gasEnvironment: this.getEffectiveEmailEnvironment() ?? null,
      stagingAllowlistConfigured: this.getConfiguredTestRecipientAllowlist().length > 0,
      senderAlignment: {
        emailFromAligned: env.EMAIL_FROM.toLowerCase() === DESIGNATED_OFFICIAL_EMAIL_FROM,
        senderNameAligned: env.GMAIL_SENDER_NAME === DESIGNATED_OFFICIAL_SENDER_NAME,
        gasExpectedSenderAligned:
          !env.GAS_EXPECTED_SENDER_EMAIL ||
          env.GAS_EXPECTED_SENDER_EMAIL.toLowerCase() === DESIGNATED_OFFICIAL_EMAIL_FROM,
      },
      gasConfigured: Boolean(
        env.EMAIL_PROVIDER === 'gas' &&
          env.GAS_ENVIRONMENT &&
          env.GAS_WEBHOOK_URL &&
          env.GAS_HMAC_SECRET
      ),
      gmailOAuthConfigured: Boolean(
        env.EMAIL_PROVIDER === 'gmail_oauth' &&
          env.GMAIL_OAUTH_CLIENT_ID &&
          env.GMAIL_OAUTH_CLIENT_SECRET &&
          env.GMAIL_OAUTH_REFRESH_TOKEN &&
          env.GMAIL_SENDER_EMAIL
      ),
      quotaPolicy: {
        dailySoftLimit: this.dailySoftLimit,
        mandatoryReserve: this.mandatoryReserve,
        sentToday,
        failedToday,
        latestRemainingDailyQuota: latestQuotaLog?.remainingDailyQuota ?? null,
        quotaObservedAt: latestQuotaLog?.createdAt ? latestQuotaLog.createdAt.toISOString() : null,
      },
      queue: {
        queued: queueQueued,
        locked: queueLocked,
        retrying: queueRetrying,
        deadLetter: queueDeadLetter,
      },
      ...(gasHealth ? { gasHealth } : {}),
    };
  }

  public async getAdminDeliveryLogs(query: {
    page?: number;
    limit?: number;
    status?: EmailDeliveryAttemptStatus;
  }) {
    const page = Math.max(query.page || 1, 1);
    const limit = Math.min(Math.max(query.limit || 20, 1), 100);
    const skip = (page - 1) * limit;

    const where: Prisma.EmailDeliveryLogWhereInput = {
      ...(query.status ? { status: query.status } : {}),
    };

    const [logs, total] = await Promise.all([
      this.prismaClient.emailDeliveryLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          notification: {
            select: {
              id: true,
              templateCode: true,
              category: true,
              isMandatory: true,
              recipientMasked: true,
              subject: true,
              status: true,
            },
          },
        },
      }),
      this.prismaClient.emailDeliveryLog.count({ where }),
    ]);

    return {
      logs: logs.map((entry) => ({
        ...entry,
        deliveryStageLabel:
          entry.status === 'ACCEPTED_BY_GAS'
            ? '已由 GAS／郵件閘道受理（尚未代表收件匣最終送達）'
            : entry.status === 'FAILED'
              ? '投遞失敗'
              : entry.status === 'RETRY_SCHEDULED'
                ? '已排入退避重試'
                : entry.status === 'QUOTA_EXCEEDED'
                  ? '配額保留延後'
                  : entry.status === 'REJECTED_SIGNATURE'
                    ? '簽章驗證遭拒'
                    : entry.status,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  public async listEmailTemplates() {
    const existing = await this.prismaClient.emailTemplate.findMany({
      orderBy: { code: 'asc' },
    });
    const byCode = new Map(existing.map((t) => [t.code, t]));

    return Object.values(EMAIL_TEMPLATE_DEFINITIONS).map((def) => {
      const dbRow = byCode.get(def.code);
      return {
        code: def.code,
        name: dbRow?.name ?? def.name,
        category: def.category,
        isMandatory: def.isMandatory,
        subjectTemplate: dbRow?.subjectTemplate ?? def.subjectTemplate,
        previewText: dbRow?.previewText ?? def.previewText,
        version: dbRow?.version ?? 1,
        isActive: def.isMandatory ? true : (dbRow?.isActive ?? true),
        persistedInDb: Boolean(dbRow),
      };
    });
  }

  public async updateEmailTemplate(
    adminId: string,
    code: string,
    input: { name?: string; subjectTemplate?: string; previewText?: string; isActive?: boolean },
    ipAddress?: string,
    userAgent?: string
  ) {
    if (!isAllowedTemplateCode(code)) {
      throw new BadRequestError('僅允許更新白名單內的郵件樣板代碼', 'INVALID_EMAIL_TEMPLATE');
    }

    const def = EMAIL_TEMPLATE_DEFINITIONS[code];
    if (def.isMandatory && input.isActive === false) {
      throw new BadRequestError('必寄交易／安全郵件樣板不可停用', 'MANDATORY_TEMPLATE_CANNOT_DISABLE');
    }

    const updated = await this.prismaClient.emailTemplate.upsert({
      where: { code },
      create: {
        code,
        name: input.name ?? def.name,
        category: def.category,
        isMandatory: def.isMandatory,
        subjectTemplate: input.subjectTemplate ?? def.subjectTemplate,
        previewText: input.previewText ?? def.previewText,
        isActive: def.isMandatory ? true : (input.isActive ?? true),
        version: 1,
      },
      update: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.subjectTemplate !== undefined ? { subjectTemplate: input.subjectTemplate } : {}),
        ...(input.previewText !== undefined ? { previewText: input.previewText } : {}),
        ...(input.isActive !== undefined && !def.isMandatory ? { isActive: input.isActive } : {}),
        version: { increment: 1 },
      },
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_EMAIL_TEMPLATE_UPDATED',
      details: { templateCode: code, version: updated.version, isActive: updated.isActive },
      ipAddress,
      userAgent,
    });

    return updated;
  }

  public async sendAdminTestEmail(params: {
    adminId: string;
    adminEmail: string;
    recipientEmail: string;
    note?: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const normalizedTarget = params.recipientEmail.trim().toLowerCase();
    if (!isValidRecipientEmail(normalizedTarget)) {
      throw new BadRequestError('測試收件人電子郵件格式不正確', 'INVALID_RECIPIENT_EMAIL');
    }

    const allowlist = this.getConfiguredTestRecipientAllowlist();
    if (this.isStagingEmailEnvironment()) {
      if (allowlist.length === 0) {
        throw new ForbiddenError(
          'Staging 環境未設定 EMAIL_TEST_RECIPIENT_ALLOWLIST，系統已啟動 Fail-Closed 保護，禁止寄送測試郵件',
          'STAGING_ALLOWLIST_REQUIRED'
        );
      }
      if (!allowlist.includes(normalizedTarget)) {
        throw new ForbiddenError(
          'Staging 測試信僅能寄送至 EMAIL_TEST_RECIPIENT_ALLOWLIST 白名單信箱',
          'TEST_RECIPIENT_NOT_ALLOWLISTED'
        );
      }
    } else {
      const allowedSet = new Set<string>([params.adminEmail.trim().toLowerCase(), ...allowlist]);
      if (!allowedSet.has(normalizedTarget)) {
        throw new ForbiddenError(
          '為避免誤寄，測試信僅能寄送至管理員本人信箱或 EMAIL_TEST_RECIPIENT_ALLOWLIST 白名單信箱',
          'TEST_RECIPIENT_NOT_ALLOWLISTED'
        );
      }
    }

    const result = await this.enqueueAndDispatch({
      userId: params.adminId,
      recipientEmail: normalizedTarget,
      templateCode: 'SYSTEM_ANNOUNCEMENT',
      subject: '[碼上學 CODE TO KNOW Staging] 系統郵件派送測試',
      persistedPayload: {
        title: 'Staging 郵件通知系統測試信',
        summary: (params.note || '此為管理員於 Staging 環境觸發的受控測試郵件。').slice(0, 300),
      },
      referenceType: 'ADMIN_TEST_SEND',
      referenceId: crypto.randomUUID(),
      dedupeKey: `admin_test:${params.adminId}:${Date.now()}:${crypto.randomBytes(4).toString('hex')}`,
    });

    await logAuditEvent({
      userId: params.adminId,
      action: 'ADMIN_EMAIL_TEST_SENT',
      details: {
        notificationId: result.notificationId,
        recipientMasked: maskEmailAddress(normalizedTarget),
        status: result.status,
      },
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });

    return {
      ...result,
      recipientMasked: maskEmailAddress(normalizedTarget),
    };
  }

  public async retryNotification(
    adminId: string,
    notificationId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const notif = await this.prismaClient.emailNotification.findUnique({
      where: { id: notificationId },
      include: { queueItem: true },
    });

    if (!notif || !notif.queueItem) {
      throw new NotFoundError('找不到指定的郵件通知或佇列項目', 'NOTIFICATION_NOT_FOUND');
    }

    if (NON_RETRYABLE_ONE_TIME_CATEGORIES.includes(notif.category)) {
      throw new BadRequestError(
        '一次性驗證信或密碼重設信因安全原則不保存明文憑證，請引導使用者重新觸發申請',
        'ONE_TIME_TOKEN_NOT_RETRYABLE'
      );
    }

    if (!['FAILED', 'DEAD_LETTER'].includes(notif.status)) {
      throw new BadRequestError('僅允許重試 FAILED 或 DEAD_LETTER 狀態之通知', 'INVALID_RETRY_STATE');
    }

    const freshJobId = crypto.randomUUID();
    const resetQueue = await this.prismaClient.emailQueue.update({
      where: { id: notif.queueItem.id },
      data: {
        jobId: freshJobId,
        status: 'QUEUED',
        attempts: 0,
        nextRetryAt: new Date(),
        lockedAt: null,
        lockedBy: null,
        lastErrorCode: null,
        lastError: null,
      },
    });

    await this.prismaClient.emailNotification.update({
      where: { id: notif.id },
      data: { status: 'QUEUED' },
    });

    const rawPayload =
      notif.payloadJson && typeof notif.payloadJson === 'object'
        ? (notif.payloadJson as Record<string, unknown>)
        : {};
    const variables: Record<string, string | number | boolean> = {};
    for (const [k, v] of Object.entries(rawPayload)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        variables[k] = v;
      }
    }

    const result = await this.dispatchQueueRecord({
      notification: notif,
      queueItem: resetQueue,
      variables,
    });

    await logAuditEvent({
      userId: adminId,
      action: 'ADMIN_EMAIL_RETRY_TRIGGERED',
      details: { notificationId, newJobId: freshJobId, status: result.status },
      ipAddress,
      userAgent,
    });

    return result;
  }
}

export const persistentEmailService = new PersistentEmailService();
