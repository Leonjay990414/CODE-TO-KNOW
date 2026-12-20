import crypto from 'node:crypto';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { persistentEmailService } from '../../services/persistent-email.service.js';
import { standaloneEmailServiceClient } from '../../services/email-service-client.js';
import { AppError, BadRequestError, TooManyRequestsError } from '../../utils/errors.js';
import { recordSecurityEventSafely } from '../../utils/security-events.js';
import { logAuditEvent } from '../../utils/audit.js';
import { VerificationPurpose } from './auth.schema.js';

const PURPOSE_LABELS: Record<VerificationPurpose, string> = {
  REGISTER: '會員註冊信箱驗證',
  PASSWORD_RESET: '忘記密碼重設驗證',
  PASSWORD_CHANGE: '變更密碼安全驗證',
  PROFILE_UPDATE: '修改個人重要資料驗證',
  EMAIL_CHANGE_OLD: '更換信箱（原信箱所有權確認）',
  EMAIL_CHANGE_NEW: '更換信箱（新信箱有效性驗證）',
  GOOGLE_LINK: '連結 Google 帳號安全驗證',
  SECURITY_VERIFY: '帳號安全敏感操作驗證',
};

const RESEND_COOLDOWN_MS = 60_000;
const DAILY_PURPOSE_CAP = 10;
const IP_HOURLY_WINDOW_MS = 60 * 60_000;
const MAX_VERIFY_ATTEMPTS = 5;

function getChallengeTtlMinutes(): number {
  const configured = Number(env.OTP_EXPIRES_MINUTES);
  if (Number.isFinite(configured) && configured >= 1 && configured <= 30) {
    return Math.floor(configured);
  }
  return 15;
}

function getVerificationPepper(): string {
  if (env.VERIFICATION_CODE_PEPPER && env.VERIFICATION_CODE_PEPPER.length >= 16) {
    return env.VERIFICATION_CODE_PEPPER;
  }
  return crypto.createHmac('sha256', env.SESSION_SECRET).update('ctk-otp-pepper-v1').digest('hex');
}

export function generateNumericOtp(digits = env.VERIFICATION_CODE_LENGTH): string {
  const safeDigits = Math.min(Math.max(digits, 6), 8);
  let code = '';
  for (let i = 0; i < safeDigits; i += 1) {
    code += String(crypto.randomInt(0, 10));
  }
  return code;
}

export function hashOtpChallenge(email: string, purpose: VerificationPurpose, rawCode: string): string {
  const normalized = `${email.trim().toLowerCase()}|${purpose}|${rawCode.trim()}`;
  return crypto.createHmac('sha256', getVerificationPepper()).update(normalized, 'utf8').digest('hex');
}

export function maskEmailForTelemetry(email: string): string {
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2) return '***';
  const [local, domain] = parts;
  const visible = local.length <= 2 ? `${local[0] || '*'}***` : `${local.slice(0, 2)}***${local.slice(-1)}`;
  return `${visible}@${domain}`;
}

export class VerificationCodeService {
  async issueChallenge(params: {
    userId?: string | null;
    targetEmail: string;
    displayName?: string;
    purpose: VerificationPurpose;
    ipAddress?: string;
    bypassCooldownInTest?: boolean;
    allowTestMockDispatch?: boolean;
  }): Promise<{
    challengeId: string;
    expiresAt: string;
    cooldownSeconds: number;
    dispatched: boolean;
    dispatchStatus: string;
    deliveryStage: 'API_ACCEPTED' | 'SENT_BY_GMAIL' | 'FAILED' | 'TEST_ONLY_NO_TRANSPORT';
    /** Only populated when NODE_ENV === 'test' for deterministic automated assertions */
    testOnlyRawCode?: string;
  }> {
    const email = params.targetEmail.trim().toLowerCase();
    const now = new Date();
    const cooldownSince = new Date(now.getTime() - RESEND_COOLDOWN_MS);
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60_000);

    // Rate-check cooldown + daily cap
    if (typeof (prisma as any)?.verificationChallenge?.findFirst === 'function') {
      const latest = await (prisma as any).verificationChallenge.findFirst({
        where: { targetEmail: email, purpose: params.purpose, createdAt: { gte: cooldownSince } },
        orderBy: { createdAt: 'desc' },
      });
      if (latest && !(env.NODE_ENV === 'test' && params.bypassCooldownInTest)) {
        const waitSec = Math.max(
          1,
          Math.ceil((latest.createdAt.getTime() + RESEND_COOLDOWN_MS - now.getTime()) / 1000)
        );
        throw new TooManyRequestsError(
          `驗證碼發送過於頻繁，請於 ${waitSec} 秒後再試`,
          'OTP_COOLDOWN_ACTIVE'
        );
      }

      const recentCount = await (prisma as any).verificationChallenge.count({
        where: { targetEmail: email, purpose: params.purpose, createdAt: { gte: dayAgo } },
      });
      if (recentCount >= DAILY_PURPOSE_CAP) {
        throw new TooManyRequestsError(
          '24 小時內申請驗證碼次數已達上限，請稍後再試',
          'OTP_DAILY_LIMIT_EXCEEDED'
        );
      }

      if (params.ipAddress && params.ipAddress.trim()) {
        const hourAgo = new Date(now.getTime() - IP_HOURLY_WINDOW_MS);
        const ipRecentCount = await (prisma as any).verificationChallenge.count({
          where: { ipAddress: params.ipAddress.trim(), createdAt: { gte: hourAgo } },
        });
        if (ipRecentCount >= env.OTP_IP_HOURLY_CAP) {
          void recordSecurityEventSafely({
            eventType: 'VERIFICATION_CODE_FAILED',
            severity: 'HIGH',
            userId: params.userId ?? undefined,
            email: maskEmailForTelemetry(email),
            ipAddress: params.ipAddress,
            details: { purpose: params.purpose, reason: 'IP_HOURLY_LIMIT', ipRecentCount },
          });
          throw new TooManyRequestsError(
            '此網路來源申請驗證碼過於頻繁，請稍後再試',
            'OTP_IP_RATE_LIMIT_EXCEEDED'
          );
        }
      }

      // Invalidate any prior unused challenges for the same email & purpose (replay/stale prevention)
      await (prisma as any).verificationChallenge.updateMany({
        where: { targetEmail: email, purpose: params.purpose, usedAt: null },
        data: { usedAt: now },
      });
    }

    const ttlMinutes = getChallengeTtlMinutes();
    const rawCode = generateNumericOtp(env.VERIFICATION_CODE_LENGTH);
    const codeHash = hashOtpChallenge(email, params.purpose, rawCode);
    const expiresAt = new Date(now.getTime() + ttlMinutes * 60_000);

    let challengeId = crypto.randomUUID();
    if (typeof (prisma as any)?.verificationChallenge?.create === 'function') {
      const created = await (prisma as any).verificationChallenge.create({
        data: {
          userId: params.userId ?? null,
          purpose: params.purpose,
          targetEmail: email,
          codeHash,
          expiresAt,
          attempts: 0,
          maxAttempts: MAX_VERIFY_ATTEMPTS,
          ipAddress: params.ipAddress ?? null,
        },
      });
      challengeId = created.id;
    }

    // Dispatch via standalone CODE-TO-KNOW-EMAIL-SERVICE first if configured; fallback only to real VERIFICATION_CODE transports.
    let dispatched = false;
    let dispatchStatus = 'NOT_CONFIGURED';
    let deliveryStage: 'API_ACCEPTED' | 'SENT_BY_GMAIL' | 'FAILED' | 'TEST_ONLY_NO_TRANSPORT' = 'FAILED';
    let failureStatusCode = 503;
    let failureErrorCode = 'EMAIL_SERVICE_NOT_CONFIGURED';
    let failureMessage = '電子郵件驗證服務尚未設定或無法連線，請確認 EMAIL_SERVICE_URL 與 GAS 設定後再試';

    const variables = {
      displayName: (params.displayName || '學習者').trim() || '學習者',
      verificationCode: rawCode,
      expiresMinutes: ttlMinutes,
      purposeLabel: PURPOSE_LABELS[params.purpose],
    };

    const cleanupUndeliveredChallenge = async () => {
      if (typeof (prisma as any)?.verificationChallenge?.delete === 'function') {
        await (prisma as any).verificationChallenge.delete({ where: { id: challengeId } }).catch(async () => {
          if (typeof (prisma as any)?.verificationChallenge?.updateMany === 'function') {
            await (prisma as any).verificationChallenge
              .updateMany({ where: { id: challengeId, usedAt: null }, data: { usedAt: new Date() } })
              .catch(() => {});
          }
        });
      } else if (typeof (prisma as any)?.verificationChallenge?.updateMany === 'function') {
        await (prisma as any).verificationChallenge
          .updateMany({ where: { id: challengeId, usedAt: null }, data: { usedAt: new Date() } })
          .catch(() => {});
      }
    };

    if (standaloneEmailServiceClient.isConfigured()) {
      const remoteRes = await standaloneEmailServiceClient.dispatchTemplate({
        userId: params.userId ?? null,
        recipientEmail: email,
        templateCode: 'VERIFICATION_CODE',
        isMandatory: true,
        dedupeKey: `vcode:${challengeId}`,
        variables,
      });
      dispatched = remoteRes.ok;
      dispatchStatus = remoteRes.status;
      if (remoteRes.ok) {
        deliveryStage = 'API_ACCEPTED';
      } else {
        failureErrorCode = remoteRes.errorCode || remoteRes.status || 'EMAIL_DISPATCH_FAILED';
        if (
          failureErrorCode === 'RECIPIENT_NOT_IN_TEST_ALLOWLIST' ||
          failureErrorCode === 'STAGING_ALLOWLIST_REQUIRED'
        ) {
          failureStatusCode = 403;
          failureMessage = '此收件信箱尚未列入測試環境收件白名單，無法於 Staging 發送驗證碼';
        } else if (remoteRes.status === 'QUOTA_EXCEEDED' || failureErrorCode === 'QUOTA_EXCEEDED') {
          failureStatusCode = 503;
          failureMessage = '今日郵件系統配額已達上限，請稍後再試';
        } else if (
          remoteRes.status === 'REJECTED_SIGNATURE' ||
          failureErrorCode === 'INVALID_SIGNATURE' ||
          failureErrorCode === 'UNAUTHORIZED_SERVICE'
        ) {
          failureStatusCode = 502;
          failureMessage = '郵件服務安全驗證失敗，請聯繫系統管理員檢查金鑰與 GAS 設定';
        } else {
          failureStatusCode = 503;
          failureMessage = '驗證碼郵件服務目前無法連線或寄送失敗，請稍後再試';
        }
      }
    } else {
      const fallbackProvider = persistentEmailService.getProviderName();
      if (fallbackProvider === 'GAS_GMAIL' || fallbackProvider === 'GMAIL_OAUTH') {
        const localRes = await persistentEmailService.notifySafely({
          userId: params.userId ?? null,
          recipientEmail: email,
          templateCode: 'VERIFICATION_CODE',
          persistedPayload: {
            displayName: variables.displayName,
            expiresMinutes: ttlMinutes,
            purposeLabel: variables.purposeLabel,
            verificationChallengeId: challengeId,
          },
          ephemeralVariables: {
            verificationCode: rawCode,
          },
          referenceType: `OTP_${params.purpose}`,
          referenceId: challengeId,
          dedupeKey: `otp:${params.purpose}:${challengeId}`,
        });
        dispatched = localRes?.attemptStatus === 'ACCEPTED_BY_GAS';
        dispatchStatus = localRes?.attemptStatus || localRes?.status || 'PERSISTED_LOCAL';
        if (dispatched) {
          deliveryStage = fallbackProvider === 'GMAIL_OAUTH' ? 'SENT_BY_GMAIL' : 'API_ACCEPTED';
        } else {
          failureErrorCode = localRes?.suppressedReason || localRes?.attemptStatus || 'EMAIL_DISPATCH_FAILED';
          if (
            failureErrorCode === 'RECIPIENT_NOT_IN_TEST_ALLOWLIST' ||
            failureErrorCode === 'STAGING_ALLOWLIST_REQUIRED'
          ) {
            failureStatusCode = 403;
            failureMessage = '此收件信箱尚未列入測試環境收件白名單，無法發送驗證碼';
          } else {
            failureStatusCode = 503;
            failureMessage = '驗證碼郵件寄送失敗，請確認郵件派送設定或稍後再試';
          }
        }
      } else if (env.NODE_ENV === 'test' && params.allowTestMockDispatch) {
        dispatched = false;
        dispatchStatus = 'TEST_ONLY_NO_TRANSPORT';
        deliveryStage = 'TEST_ONLY_NO_TRANSPORT';
      }
    }

    if (!dispatched && !(env.NODE_ENV === 'test' && params.allowTestMockDispatch)) {
      await cleanupUndeliveredChallenge();
      void recordSecurityEventSafely({
        eventType: 'VERIFICATION_CODE_FAILED',
        severity: 'WARNING',
        userId: params.userId ?? undefined,
        email: maskEmailForTelemetry(email),
        ipAddress: params.ipAddress,
        details: {
          stage: 'DISPATCH_FAILED',
          purpose: params.purpose,
          challengeId,
          dispatchStatus,
          errorCode: failureErrorCode,
        },
      });
      throw new AppError(failureStatusCode, failureMessage, failureErrorCode);
    }

    void recordSecurityEventSafely({
      eventType: 'VERIFICATION_CODE_ISSUED',
      severity: 'INFO',
      userId: params.userId ?? undefined,
      email: maskEmailForTelemetry(email),
      ipAddress: params.ipAddress,
      details: { purpose: params.purpose, challengeId, dispatchStatus, deliveryStage },
    });
    if (typeof (prisma as any)?.auditLog?.create === 'function') {
      void Promise.resolve()
        .then(() =>
          logAuditEvent({
            userId: params.userId ?? undefined,
            action: 'OTP_ISSUED',
            ipAddress: params.ipAddress,
            details: {
              challengeId,
              purpose: params.purpose,
              maskedEmail: maskEmailForTelemetry(email),
              deliveryStage,
              expiresMinutes: ttlMinutes,
            },
          })
        )
        .catch(() => {});
    }

    return {
      challengeId,
      expiresAt: expiresAt.toISOString(),
      cooldownSeconds: 60,
      dispatched,
      dispatchStatus,
      deliveryStage,
      ...(env.NODE_ENV === 'test' ? { testOnlyRawCode: rawCode } : {}),
    };
  }

  async verifyAndConsumeChallenge(params: {
    targetEmail: string;
    purpose: VerificationPurpose;
    code: string;
    userId?: string | null;
    ipAddress?: string;
    consume?: boolean;
  }): Promise<{ challengeId: string; verified: true }> {
    const email = params.targetEmail.trim().toLowerCase();
    const trimmedCode = params.code.trim();
    const now = new Date();

    const challenge = await (prisma as any).verificationChallenge.findFirst({
      where: {
        targetEmail: email,
        purpose: params.purpose,
        ...(params.userId ? { userId: params.userId } : {}),
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!challenge) {
      void recordSecurityEventSafely({
        eventType: 'VERIFICATION_CODE_FAILED',
        severity: 'WARNING',
        userId: params.userId ?? undefined,
        email: maskEmailForTelemetry(email),
        ipAddress: params.ipAddress,
        details: { purpose: params.purpose, reason: 'NO_ACTIVE_CHALLENGE' },
      });
      throw new BadRequestError('驗證碼不存在或已失效，請重新取得驗證碼', 'INVALID_OR_MISSING_CODE');
    }

    if (challenge.expiresAt.getTime() < now.getTime()) {
      void recordSecurityEventSafely({
        eventType: 'VERIFICATION_CODE_FAILED',
        severity: 'WARNING',
        userId: params.userId ?? undefined,
        email: maskEmailForTelemetry(email),
        ipAddress: params.ipAddress,
        details: { purpose: params.purpose, challengeId: challenge.id, reason: 'EXPIRED' },
      });
      throw new BadRequestError('驗證碼已過期，請重新取得驗證碼', 'CODE_EXPIRED');
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      void recordSecurityEventSafely({
        eventType: 'VERIFICATION_CODE_FAILED',
        severity: 'HIGH',
        userId: params.userId ?? undefined,
        email: maskEmailForTelemetry(email),
        ipAddress: params.ipAddress,
        details: { purpose: params.purpose, challengeId: challenge.id, reason: 'MAX_ATTEMPTS' },
      });
      throw new TooManyRequestsError(
        '驗證碼錯誤次數已達上限，請重新申請驗證碼',
        'CODE_MAX_ATTEMPTS_EXCEEDED'
      );
    }

    const expectedHash = hashOtpChallenge(email, params.purpose, trimmedCode);
    const actualBuf = Buffer.from(challenge.codeHash, 'utf8');
    const expectedBuf = Buffer.from(expectedHash, 'utf8');
    const isMatch =
      actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf);

    if (!isMatch) {
      await (prisma as any).verificationChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      void recordSecurityEventSafely({
        eventType: 'VERIFICATION_CODE_FAILED',
        severity: 'WARNING',
        userId: params.userId ?? undefined,
        email: maskEmailForTelemetry(email),
        ipAddress: params.ipAddress,
        details: {
          purpose: params.purpose,
          challengeId: challenge.id,
          attempts: challenge.attempts + 1,
          reason: 'MISMATCH',
        },
      });
      throw new BadRequestError('驗證碼不正確，請重新確認', 'INVALID_CODE');
    }

    if (params.consume !== false) {
      const updated = await (prisma as any).verificationChallenge.updateMany({
        where: { id: challenge.id, usedAt: null },
        data: { usedAt: now },
      });
      if (!updated || updated.count === 0) {
        throw new BadRequestError('此驗證碼已被使用，請重新申請', 'CODE_ALREADY_USED');
      }
    }

    void recordSecurityEventSafely({
      eventType: 'VERIFICATION_CODE_VERIFIED',
      severity: 'INFO',
      userId: params.userId ?? undefined,
      email: maskEmailForTelemetry(email),
      ipAddress: params.ipAddress,
      details: { purpose: params.purpose, challengeId: challenge.id },
    });
    if (typeof (prisma as any)?.auditLog?.create === 'function') {
      void Promise.resolve()
        .then(() =>
          logAuditEvent({
            userId: params.userId ?? undefined,
            action: 'OTP_VERIFIED',
            ipAddress: params.ipAddress,
            details: {
              challengeId: challenge.id,
              purpose: params.purpose,
              maskedEmail: maskEmailForTelemetry(email),
            },
          })
        )
        .catch(() => {});
    }

    return { challengeId: challenge.id, verified: true };
  }
}

export const verificationCodeService = new VerificationCodeService();
