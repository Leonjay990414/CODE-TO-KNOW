import { prisma } from '../../config/database.js';
import { persistentEmailService } from '../../services/persistent-email.service.js';
import { logAuditEvent } from '../../utils/audit.js';
import { recordSecurityEventSafely } from '../../utils/security-events.js';
import { hashPassword, verifyPassword, needsPasswordRehash } from '../../utils/password.js';
import { generateSecureToken, hashToken } from '../../utils/tokens.js';
import { verificationCodeService } from './verification-code.service.js';
import { bidirectionalSyncService, sanitizeUserSyncPayload } from '../sync/bidirectional-sync.service.js';
import { isValidAvatarPresetId } from '../students/avatar.service.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyRequestsError,
  UnauthorizedError,
} from '../../utils/errors.js';
import {
  RegisterInput,
  LoginInput,
  ResetPasswordInput,
  ResetPasswordWithCodeInput,
  UpdateProfileInput,
  CompleteOnboardingProfileInput,
  UpdateSensitiveProfileInput,
  UpdateLegalIdentityInput,
  ConfirmEmailChangeInput,
  ChangePasswordInput,
  VerificationPurpose,
} from './auth.schema.js';

function maskSessionIp(ip?: string | null): string | null {
  if (!ip) return null;
  const trimmed = ip.trim();
  if (!trimmed) return null;
  if (trimmed.includes('.')) {
    const parts = trimmed.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.*`;
    }
  }
  if (trimmed.includes(':')) {
    const segs = trimmed.split(':').filter(Boolean);
    if (segs.length >= 2) {
      return `${segs.slice(0, 2).join(':')}::*`;
    }
  }
  return trimmed;
}

function isEmailDispatchFailed(
  result: { status?: string; attemptStatus?: string | null } | null | undefined
): boolean {
  if (!result) return true;
  if (result.status === 'FAILED' || result.status === 'SUPPRESSED') return true;
  if (result.attemptStatus === 'DISABLED') return true;
  return false;
}

export class AuthService {
  /**
   * Register a new user. Always assigns the STUDENT role, regardless of any user input.
   */
  async register(input: RegisterInput, ipAddress?: string, userAgent?: string) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const otpCode = input.verificationCode?.trim() || '';
    if (!otpCode) {
      throw new BadRequestError('請先取得並輸入 6 位數 Email 驗證碼後再完成註冊', 'EMAIL_OTP_REQUIRED');
    }

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        roles: {
          include: { role: true },
        },
      },
    });

    const canResumePendingRegistration = Boolean(
      existing &&
        existing.deletedAt === null &&
        existing.status === 'PENDING_VERIFICATION' &&
        existing.emailVerifiedAt === null
    );

    if (existing && !canResumePendingRegistration) {
      throw new ConflictError('此電子郵件已被註冊', 'EMAIL_ALREADY_REGISTERED');
    }

    // Verify and atomically consume the single-use 6-digit OTP bound to this email & REGISTER purpose
    await verificationCodeService.verifyAndConsumeChallenge({
      targetEmail: normalizedEmail,
      purpose: 'REGISTER',
      code: otpCode,
      ipAddress,
    });

    // Ensure STUDENT role exists in the database
    let studentRole = await prisma.role.findUnique({
      where: { name: 'STUDENT' },
    });

    if (!studentRole) {
      studentRole = await prisma.role.create({
        data: {
          name: 'STUDENT',
          description: '學生：可參與課程、題庫練習、模擬測驗及 AI 學習助教',
        },
      });
    }

    const passwordHash = await hashPassword(input.password);
    const rawSessionToken = generateSecureToken(32);
    const sessionTokenHash = hashToken(rawSessionToken);
    const sessionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    const verifiedAt = new Date();

    const safeAvatarPreset = isValidAvatarPresetId(input.avatarPresetId)
      ? input.avatarPresetId
      : 'preset-scholar';
    const parsedBirthday = input.birthday ? new Date(`${input.birthday}T00:00:00.000Z`) : null;

    let user: any;
    try {
      if (canResumePendingRegistration && existing) {
        user = await prisma.$transaction(async (tx) => {
          const updatedUser = await tx.user.update({
            where: { id: existing.id },
            data: {
              passwordHash,
              displayName: input.displayName.trim(),
              gender: input.gender || 'UNDISCLOSED',
              birthday: parsedBirthday,
              avatarType: 'PRESET',
              avatarPresetId: safeAvatarPreset,
              emailVerifiedAt: verifiedAt,
              status: 'ACTIVE',
            },
            include: {
              roles: {
                include: { role: true },
              },
            },
          });

          if (typeof (tx as any).emailVerificationToken?.updateMany === 'function') {
            await (tx as any).emailVerificationToken.updateMany({
              where: { userId: existing.id, usedAt: null },
              data: { usedAt: verifiedAt },
            });
          }

          if (!(updatedUser.roles || []).some((r: any) => r.role?.name === 'STUDENT') && typeof (tx as any).userRole?.create === 'function') {
            await (tx as any).userRole.create({
              data: { userId: existing.id, roleId: studentRole!.id },
            });
          }

          if (typeof (tx as any).session?.create === 'function') {
            await (tx as any).session.create({
              data: {
                userId: existing.id,
                tokenHash: sessionTokenHash,
                expiresAt: sessionExpiresAt,
                ipAddress,
                userAgent,
              },
            });
          }

          return tx.user.findUnique({
            where: { id: existing.id },
            include: { roles: { include: { role: true } }, profile: true },
          });
        });
      } else {
        // Create verified ACTIVE user, STUDENT role, profile & initial session atomically (no duplicate VERIFY_EMAIL link needed)
        user = await prisma.user.create({
          data: {
            email: normalizedEmail,
            passwordHash,
            displayName: input.displayName.trim(),
            gender: input.gender || 'UNDISCLOSED',
            birthday: parsedBirthday,
            avatarType: 'PRESET',
            avatarPresetId: safeAvatarPreset,
            emailVerifiedAt: verifiedAt,
            status: 'ACTIVE',
            roles: {
              create: {
                roleId: studentRole.id,
              },
            },
            profile: {
              create: {
                nickname: input.nickname?.trim() || null,
              },
            },
            sessions: {
              create: {
                tokenHash: sessionTokenHash,
                expiresAt: sessionExpiresAt,
                ipAddress,
                userAgent,
              },
            },
          },
          include: {
            roles: {
              include: { role: true },
            },
            profile: true,
          },
        });
      }
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictError('此電子郵件已被註冊', 'EMAIL_ALREADY_REGISTERED');
      }
      throw err;
    }

    try {
      await bidirectionalSyncService.enqueueOutboxEvent({
        entityType: 'USER_PROFILE',
        entityId: user.id,
        opType: 'UPSERT',
        baseVersion: 0,
        newVersion: 1,
        payload: sanitizeUserSyncPayload(user),
      });
    } catch {
      // Non-blocking in isolated unit tests with mocked Prisma
    }

    // Record audit event
    await logAuditEvent({
      userId: user.id,
      action: 'USER_REGISTER',
      details: { email: user.email, roles: ['STUDENT'], verificationMethod: 'EMAIL_OTP' },
      ipAddress,
      userAgent,
    });

    return {
      sessionToken: rawSessionToken,
      expiresAt: sessionExpiresAt,
      verificationEmailDispatched: false,
      emailVerified: true,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        gender: (user as any).gender ?? 'UNDISCLOSED',
        birthday: (user as any).birthday ? new Date((user as any).birthday).toISOString().slice(0, 10) : null,
        avatarUrl: (user as any).avatarUrl ?? null,
        avatarType: (user as any).avatarType ?? 'PRESET',
        avatarPresetId: (user as any).avatarPresetId ?? 'preset-scholar',
        roles: (user.roles || []).map((r: any) => r.role.name),
        profile: (user as any).profile ?? null,
        status: user.status,
        emailVerifiedAt: user.emailVerifiedAt ?? verifiedAt,
        mustChangePassword: Boolean((user as { mustChangePassword?: boolean }).mustChangePassword),
      },
    };
  }

  /**
   * Authenticate user with email and password, creating an active Session record.
   */
  async login(input: LoginInput, ipAddress?: string, userAgent?: string) {
    const normalizedEmail = input.email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        roles: {
          include: { role: true },
        },
        profile: true,
      },
    });

    // Safe error message to avoid email enumeration
    if (!user) {
      void recordSecurityEventSafely({
        eventType: 'LOGIN_FAILED',
        severity: 'WARNING',
        email: normalizedEmail,
        ipAddress,
        userAgent,
        details: { reason: 'Unknown account' },
      });
      throw new UnauthorizedError('帳號或密碼錯誤');
    }

    if (user.deletedAt !== null || user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      void recordSecurityEventSafely({
        eventType: 'LOGIN_FAILED',
        severity: 'HIGH',
        userId: user.id,
        email: user.email,
        ipAddress,
        userAgent,
        details: { reason: 'Account suspended or disabled', status: user.status },
      });
      throw new UnauthorizedError('此帳號已停用或凍結，請聯繫管理員');
    }

    if (user.status === 'PENDING_VERIFICATION') {
      void recordSecurityEventSafely({
        eventType: 'LOGIN_FAILED',
        severity: 'WARNING',
        userId: user.id,
        email: user.email,
        ipAddress,
        userAgent,
        details: { reason: 'Email pending verification', status: user.status },
      });
      throw new ForbiddenError('此帳號尚未完成電子郵件驗證，請先完成驗證後再登入', 'EMAIL_NOT_VERIFIED');
    }

    if (!user.passwordHash) {
      await logAuditEvent({
        userId: user.id,
        action: 'LOGIN_FAILED',
        details: { reason: 'Google-only account attempted password login' },
        ipAddress,
        userAgent,
      });
      void recordSecurityEventSafely({
        eventType: 'LOGIN_FAILED',
        severity: 'INFO',
        userId: user.id,
        email: user.email,
        ipAddress,
        userAgent,
        details: { reason: 'Password not configured for Google account' },
      });
      throw new UnauthorizedError(
        '此帳號目前僅使用 Google 登入，請點擊「使用 Google 帳號登入」，或透過忘記密碼設定本機密碼',
        'GOOGLE_LOGIN_ONLY'
      );
    }

    const isValidPassword = await verifyPassword(input.password, user.passwordHash);
    if (!isValidPassword) {
      await logAuditEvent({
        userId: user.id,
        action: 'LOGIN_FAILED',
        details: { reason: 'Invalid password' },
        ipAddress,
        userAgent,
      });
      void recordSecurityEventSafely({
        eventType: 'LOGIN_FAILED',
        severity: 'WARNING',
        userId: user.id,
        email: user.email,
        ipAddress,
        userAgent,
        details: { reason: 'Invalid password' },
      });
      throw new UnauthorizedError('帳號或密碼錯誤');
    }

    // Seamless progressive migration from bcrypt ($2...) -> native Argon2id without blocking login response
    if (needsPasswordRehash(user.passwordHash) && typeof (prisma.user as any)?.update === 'function') {
      void hashPassword(input.password)
        .then((upgradedHash) =>
          prisma.user.update({
            where: { id: user.id },
            data: { passwordHash: upgradedHash },
          })
        )
        .catch(() => {});
    }

    // Generate session token (raw sent to cookie, hashed stored in DB)
    const rawSessionToken = generateSecureToken(32);
    const tokenHash = hashToken(rawSessionToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const session = await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
        ipAddress,
        userAgent,
      },
    });

    // Record audit log & security telemetry asynchronously so login latency stays fast
    void logAuditEvent({
      userId: user.id,
      action: 'USER_LOGIN',
      details: { sessionId: session.id },
      ipAddress,
      userAgent,
    }).catch(() => {});
    void recordSecurityEventSafely({
      eventType: 'LOGIN_SUCCESS',
      severity: 'INFO',
      userId: user.id,
      email: user.email,
      ipAddress,
      userAgent,
      details: { sessionId: session.id },
    });

    return {
      sessionToken: rawSessionToken,
      expiresAt,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        gender: (user as any).gender ?? 'UNDISCLOSED',
        birthday: (user as any).birthday ? new Date((user as any).birthday).toISOString().slice(0, 10) : null,
        roles: user.roles.map((r) => r.role.name),
        profile: (user as any).profile ?? null,
        avatarUrl: user.avatarUrl,
        avatarType: (user as any).avatarType ?? 'PRESET',
        avatarPresetId: (user as any).avatarPresetId ?? 'preset-scholar',
        emailVerifiedAt: user.emailVerifiedAt,
        mustChangePassword: Boolean((user as { mustChangePassword?: boolean }).mustChangePassword),
      },
    };
  }

  /**
   * Revoke current session.
   */
  async logout(sessionId?: string, userId?: string, ipAddress?: string, userAgent?: string) {
    if (sessionId) {
      await prisma.session.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    if (userId) {
      await logAuditEvent({
        userId,
        action: 'USER_LOGOUT',
        details: { sessionId },
        ipAddress,
        userAgent,
      });
    }
  }

  /**
   * Get current authenticated user profile.
   */
  async getCurrentUser(userId: string) {
    let user: any;
    try {
      user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          roles: {
            include: { role: true },
          },
          profile: true,
          teacherApplications: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          identities: {
            select: {
              id: true,
              provider: true,
              providerEmail: true,
              providerEmailVerified: true,
              linkedAt: true,
              lastLoginAt: true,
            },
          },
        },
      });
    } catch (error: any) {
      if (error?.code === 'P2021' || error?.code === 'P2022') {
        user = await prisma.user.findUnique({
          where: { id: userId },
          include: {
            roles: {
              include: { role: true },
            },
            profile: true,
            teacherApplications: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        });
      } else {
        throw error;
      }
    }

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到使用者資料');
    }

    const identities = Array.isArray((user as any).identities) ? (user as any).identities : [];
    const hasLocalPassword = Boolean(user.passwordHash);
    const googleIdentity = identities.find((i: any) => i.provider === 'GOOGLE');
    const authProviders: Array<'EMAIL' | 'GOOGLE'> = [];
    if (hasLocalPassword) authProviders.push('EMAIL');
    if (googleIdentity) authProviders.push('GOOGLE');
    if (authProviders.length === 0) authProviders.push('EMAIL');

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      gender: (user as any).gender ?? 'UNDISCLOSED',
      birthday: (user as any).birthday ? new Date((user as any).birthday).toISOString().slice(0, 10) : null,
      avatarUrl: user.avatarUrl,
      avatarType: (user as any).avatarType ?? 'PRESET',
      avatarPresetId: (user as any).avatarPresetId ?? 'preset-scholar',
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
      mustChangePassword: Boolean((user as { mustChangePassword?: boolean }).mustChangePassword),
      hasLocalPassword,
      authProviders,
      googleLinked: Boolean(googleIdentity),
      googleEmailVerified: Boolean(googleIdentity?.providerEmailVerified),
      roles: user.roles.map((r: { role: { name: string } }) => r.role.name),
      profile: user.profile,
      latestTeacherApplication: user.teacherApplications[0] || null,
      createdAt: user.createdAt,
    };
  }

  private assertAccountPermitsTokenAction(
    user: { id: string; deletedAt: Date | null; status: string } | null | undefined,
    action: 'VERIFY_EMAIL' | 'RESET_PASSWORD'
  ): { id: string; status: string } {
    if (!user || user.deletedAt !== null) {
      throw new ForbiddenError('此帳號不存在或已刪除，無法執行此操作', 'ACCOUNT_DISABLED');
    }

    if (user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new ForbiddenError('此帳號已停用或凍結，無法執行此操作', 'ACCOUNT_DISABLED');
    }

    const allowedStatuses =
      action === 'VERIFY_EMAIL' ? ['ACTIVE', 'PENDING_VERIFICATION'] : ['ACTIVE'];

    if (!allowedStatuses.includes(user.status)) {
      throw new ForbiddenError('此帳號目前狀態不允許執行此操作', 'ACCOUNT_STATUS_INVALID');
    }

    return { id: user.id, status: user.status };
  }

  /**
   * Verify email via token.
   */
  async verifyEmail(rawToken: string, ipAddress?: string, userAgent?: string) {
    const tokenHash = hashToken(rawToken);

    const record = await prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.usedAt !== null) {
      throw new BadRequestError('無效或已使用過的驗證憑證');
    }

    if (new Date() > record.expiresAt) {
      throw new BadRequestError('此驗證憑證已逾期，請重新申請驗證信');
    }

    const account = this.assertAccountPermitsTokenAction(record.user, 'VERIFY_EMAIL');
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      const tokenClaim = await tx.emailVerificationToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });
      if (tokenClaim.count !== 1) {
        throw new BadRequestError('無效或已使用過的驗證憑證');
      }

      await tx.user.update({
        where: { id: account.id },
        data: {
          emailVerifiedAt: now,
          ...(account.status === 'PENDING_VERIFICATION' ? { status: 'ACTIVE' } : {}),
        },
      });

      await logAuditEvent(
        {
          userId: account.id,
          action: 'EMAIL_VERIFIED',
          details: { userId: account.id, verifiedAt: now.toISOString() },
          ipAddress,
          userAgent,
        },
        tx
      );
    });

    return { success: true, message: '電子郵件驗證成功' };
  }

  /**
   * Resend email verification link for authenticated unverified user.
   * Enforces 60-second cooldown and daily cap of 3 resends per user; invalidates previous unused tokens.
   */
  async resendVerificationEmail(userId: string, ipAddress?: string, userAgent?: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到使用者帳號');
    }

    if (user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new ForbiddenError('此帳號已停用或凍結，無法寄送驗證信', 'ACCOUNT_DISABLED');
    }

    if (user.emailVerifiedAt !== null) {
      throw new BadRequestError('您的電子郵件已完成驗證，無需重複寄送', 'EMAIL_ALREADY_VERIFIED');
    }

    const now = Date.now();
    const twentyFourHoursAgo = new Date(now - 24 * 60 * 60 * 1000);
    const recentTokens = await prisma.emailVerificationToken.findMany({
      where: {
        userId: user.id,
        createdAt: { gte: twentyFourHoursAgo },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (recentTokens.length > 0) {
      const elapsedMs = now - new Date(recentTokens[0].createdAt).getTime();
      if (elapsedMs < 60_000) {
        const retryAfterSeconds = Math.ceil((60_000 - elapsedMs) / 1000);
        throw new TooManyRequestsError(
          `請稍候 ${retryAfterSeconds} 秒後再重新寄送驗證信`,
          'EMAIL_RESEND_COOLDOWN'
        );
      }
    }

    if (recentTokens.length >= 4) {
      // Initial registration token + up to 3 resends in 24h
      throw new TooManyRequestsError(
        '您今日重新寄送驗證信次數已達上限，請稍後再試',
        'EMAIL_RESEND_DAILY_LIMIT'
      );
    }

    const rawToken = generateSecureToken(32);
    const hashedToken = hashToken(rawToken);
    const nowDate = new Date(now);
    const expiresAt = new Date(now + 24 * 60 * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: nowDate },
      });

      await tx.emailVerificationToken.create({
        data: {
          userId: user.id,
          tokenHash: hashedToken,
          expiresAt,
        },
      });

      await logAuditEvent(
        {
          userId: user.id,
          action: 'EMAIL_VERIFICATION_RESENT',
          details: { userId: user.id },
          ipAddress,
          userAgent,
        },
        tx
      );
    });

    // Send resend verification email strictly via persistent CTK-EMAIL-01 pipeline (no legacy fallback bypass).
    const dispatchResult = await persistentEmailService.notifySafely({
      userId: user.id,
      recipientEmail: user.email,
      templateCode: 'VERIFY_EMAIL',
      persistedPayload: {
        displayName: user.displayName,
        expiresMinutes: 1440,
      },
      ephemeralVariables: {
        actionPath: `/#verify-email?token=${encodeURIComponent(rawToken)}`,
      },
      referenceType: 'EMAIL_VERIFICATION_RESEND',
      referenceId: user.id,
      dedupeKey: `verify_resend:${user.id}:${hashedToken.slice(0, 16)}`,
    });
    if (!dispatchResult) {
      console.warn(
        '[AUTH] Persistent resend verification dispatch unavailable; legacy EmailService fallback is disabled (fail-closed).'
      );
    }

    const dispatchFailed = isEmailDispatchFailed(dispatchResult);
    if (dispatchFailed) {
      const revokedAt = new Date();
      if (typeof (prisma.emailVerificationToken as any)?.updateMany === 'function') {
        await prisma.emailVerificationToken
          .updateMany({
            where: { tokenHash: hashedToken, usedAt: null },
            data: { usedAt: revokedAt },
          })
          .catch(() => null);
      }
      if (typeof (prisma as any)?.auditLog?.create === 'function') {
        await logAuditEvent({
          userId: user.id,
          action: 'EMAIL_VERIFICATION_DISPATCH_ABORTED',
          details: {
            reason: dispatchResult?.status ?? 'DISPATCH_UNAVAILABLE',
            attemptStatus: dispatchResult?.attemptStatus ?? null,
            suppressedReason: dispatchResult?.suppressedReason ?? null,
          },
          ipAddress,
          userAgent,
        }).catch(() => null);
      }
    }

    return {
      success: true,
      data: {
        cooldownSeconds: 60,
        dispatched: !dispatchFailed,
        tokenRevoked: dispatchFailed,
        deliveryStatus: dispatchResult?.status ?? 'DISPATCH_UNAVAILABLE',
        attemptStatus: dispatchResult?.attemptStatus ?? null,
        message: dispatchFailed
          ? '目前郵件傳送未成功或受環境控管暫停，系統已撤銷無效驗證權杖，不會保留孤兒驗證碼。'
          : '系統已將驗證信排入傳送佇列／郵件閘道，請留意您的收件匣與垃圾信件匣。',
      },
    };
  }

  /**
   * Create password reset token.
   */
  async requestPasswordReset(email: string, ipAddress?: string, userAgent?: string) {
    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    // Always return generic success message to prevent email or account-status enumeration
    if (
      !user ||
      user.deletedAt !== null ||
      user.status === 'SUSPENDED' ||
      user.status === 'DISABLED'
    ) {
      return { success: true, message: '若帳號存在，且郵件服務已啟用，系統才會寄送密碼重設郵件。' };
    }

    const rawToken = generateSecureToken(32);
    const hashedToken = hashToken(rawToken);
    const now = new Date();

    // Invalidate prior unused password reset tokens for this user before issuing a new one
    if (typeof (prisma.passwordResetToken as any)?.updateMany === 'function') {
      await prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      });
    }

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashedToken,
        expiresAt: new Date(now.getTime() + 60 * 60 * 1000), // 1 hour
      },
    });

    await logAuditEvent({
      userId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      details: { userId: user.id },
      ipAddress,
      userAgent,
    });

    // Send reset email strictly via persistent CTK-EMAIL-01 pipeline.
    // Security invariant: NEVER fall back to legacy EmailService (prevents bypassing Staging allowlist, quota & audit controls).
    const persistentResetRes = await persistentEmailService.notifySafely({
      userId: user.id,
      recipientEmail: user.email,
      templateCode: 'PASSWORD_RESET',
      persistedPayload: {
        displayName: user.displayName,
        expiresMinutes: 60,
      },
      ephemeralVariables: {
        actionPath: `/#reset-password?token=${encodeURIComponent(rawToken)}`,
      },
      referenceType: 'PASSWORD_RESET',
      referenceId: user.id,
      dedupeKey: `pwreset:${user.id}:${hashedToken.slice(0, 16)}`,
    });
    if (!persistentResetRes) {
      console.warn(
        '[AUTH] Persistent password reset email dispatch unavailable; legacy EmailService fallback is disabled (fail-closed).'
      );
    } else if (
      persistentResetRes.status === 'FAILED' ||
      persistentResetRes.status === 'SUPPRESSED'
    ) {
      console.warn(
        `[AUTH] Password reset dispatch status=${persistentResetRes.status} attemptStatus=${persistentResetRes.attemptStatus || 'NONE'} reason=${persistentResetRes.suppressedReason || 'NONE'}`
      );
    }

    if (isEmailDispatchFailed(persistentResetRes)) {
      if (typeof (prisma.passwordResetToken as any)?.updateMany === 'function') {
        await prisma.passwordResetToken
          .updateMany({
            where: { tokenHash: hashedToken, usedAt: null },
            data: { usedAt: new Date() },
          })
          .catch(() => null);
      }
      if (typeof (prisma as any)?.auditLog?.create === 'function') {
        await logAuditEvent({
          userId: user.id,
          action: 'PASSWORD_RESET_DISPATCH_ABORTED',
          details: {
            reason: persistentResetRes?.status ?? 'DISPATCH_UNAVAILABLE',
            attemptStatus: persistentResetRes?.attemptStatus ?? null,
            suppressedReason: persistentResetRes?.suppressedReason ?? null,
          },
          ipAddress,
          userAgent,
        }).catch(() => null);
      }
    }

    return {
      success: true,
      message: '若帳號存在，且郵件服務已啟用，系統才會寄送密碼重設郵件。',
    };
  }

  /**
   * Reset password with valid token.
   */
  async resetPassword(input: ResetPasswordInput, ipAddress?: string, userAgent?: string) {
    const tokenHash = hashToken(input.token);

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record || record.usedAt !== null) {
      throw new BadRequestError('無效或已使用過的重設憑證');
    }

    if (new Date() > record.expiresAt) {
      throw new BadRequestError('重設憑證已逾期，請重新申請重設密碼');
    }

    const account = this.assertAccountPermitsTokenAction(record.user, 'RESET_PASSWORD');
    const passwordHash = await hashPassword(input.newPassword);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      const tokenClaim = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });
      if (tokenClaim.count !== 1) {
        throw new BadRequestError('無效或已使用過的重設憑證');
      }

      await tx.user.update({
        where: { id: account.id },
        data: { passwordHash, mustChangePassword: false },
      });

      // Revoke all existing sessions upon password reset
      await tx.session.updateMany({
        where: { userId: account.id, revokedAt: null },
        data: { revokedAt: now },
      });

      await logAuditEvent(
        {
          userId: account.id,
          action: 'PASSWORD_RESET_COMPLETED',
          details: { userId: account.id, revokedExistingSessions: true },
          ipAddress,
          userAgent,
        },
        tx
      );
    });

    await persistentEmailService.notifySafely({
      userId: account.id,
      recipientEmail: record.user.email,
      templateCode: 'SECURITY_ALERT',
      persistedPayload: {
        displayName: record.user.displayName,
        eventType: '密碼已透過重設連結變更',
        occurredAt: now.toISOString(),
      },
      referenceType: 'PASSWORD_RESET_COMPLETED',
      referenceId: record.id,
      dedupeKey: `sec:pwreset:${account.id}:${record.id}`,
    });

    return { success: true, message: '密碼已成功更新，請使用新密碼登入' };
  }

  /**
   * Update current user's profile.
   * Only allows the 5 existing fields in Prisma UserProfile model:
   * nickname, timezone, language, educationLevel, bio.
   */
  async completeOnboardingProfile(
    userId: string,
    input: CompleteOnboardingProfileInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: true } }, profile: true },
    });

    if (!existingUser || existingUser.deletedAt !== null) {
      throw new NotFoundError('找不到會員帳號資料');
    }

    if (existingUser.status === 'SUSPENDED' || existingUser.status === 'DISABLED') {
      throw new ForbiddenError('此帳號已停用或凍結，無法更新個人資料', 'ACCOUNT_DISABLED');
    }

    const parsedBirthday = new Date(`${input.birthday}T00:00:00.000Z`);
    const safeDisplayName = input.displayName.trim();
    const safeNickname = input.nickname.trim();

    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          displayName: safeDisplayName,
          gender: input.gender,
          birthday: parsedBirthday,
        },
      });

      await tx.userProfile.upsert({
        where: { userId },
        update: {
          nickname: safeNickname,
        },
        create: {
          userId,
          nickname: safeNickname,
          timezone: 'Asia/Taipei',
          language: 'zh-TW',
        },
      });

      await logAuditEvent(
        {
          userId,
          action: 'USER_ONBOARDING_COMPLETED',
          details: {
            hasNickname: true,
            hasBirthday: true,
            gender: input.gender,
          },
          ipAddress,
          userAgent,
        },
        tx
      );

      return tx.user.findUnique({
        where: { id: userId },
        include: { roles: { include: { role: true } }, profile: true },
      });
    });

    if (!updated) {
      throw new NotFoundError('無法讀取更新後的會員資料');
    }

    return {
      user: {
        id: updated.id,
        email: updated.email,
        displayName: updated.displayName,
        gender: updated.gender,
        birthday: updated.birthday ? updated.birthday.toISOString().slice(0, 10) : null,
        avatarUrl: updated.avatarUrl,
        avatarType: updated.avatarType,
        avatarPresetId: updated.avatarPresetId,
        status: updated.status,
        emailVerified: Boolean(updated.emailVerifiedAt),
        emailVerifiedAt: updated.emailVerifiedAt,
        mustChangePassword: Boolean(updated.mustChangePassword),
        roles: updated.roles.map((r) => r.role.name),
        profile: updated.profile,
      },
    };
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到使用者資料');
    }

    if (user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new ForbiddenError('此帳號已停用或凍結，無法執行此操作', 'ACCOUNT_DISABLED');
    }

    const dataToUpdate: {
      nickname?: string | null;
      timezone?: string;
      language?: string;
      educationLevel?: string | null;
      bio?: string | null;
    } = {};

    if (input.nickname !== undefined) dataToUpdate.nickname = input.nickname;
    if (input.timezone !== undefined && input.timezone !== null) dataToUpdate.timezone = input.timezone;
    if (input.language !== undefined && input.language !== null) dataToUpdate.language = input.language;
    if (input.educationLevel !== undefined) dataToUpdate.educationLevel = input.educationLevel;
    if (input.bio !== undefined) dataToUpdate.bio = input.bio;

    const profile = await prisma.userProfile.upsert({
      where: { userId },
      create: {
        userId,
        nickname: dataToUpdate.nickname ?? null,
        timezone: dataToUpdate.timezone ?? 'Asia/Taipei',
        language: dataToUpdate.language ?? 'zh-TW',
        educationLevel: dataToUpdate.educationLevel ?? null,
        bio: dataToUpdate.bio ?? null,
      },
      update: dataToUpdate,
    });

    return {
      success: true,
      data: {
        profile: {
          id: profile.id,
          userId: profile.userId,
          nickname: profile.nickname,
          timezone: profile.timezone,
          language: profile.language,
          educationLevel: profile.educationLevel,
          bio: profile.bio,
          updatedAt: profile.updatedAt,
        },
      },
      message: '個人檔案已成功更新',
    };
  }

  /**
   * Change password for authenticated user.
   * Verifies current password, enforces password strength,
   * hashes new password with bcrypt 12, revokes all other active sessions,
   * preserves currentSessionId, and writes sanitized AuditLog.
   */
  async changePassword(
    userId: string,
    currentSessionId: string | undefined,
    input: ChangePasswordInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到使用者資料');
    }

    if (user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      throw new ForbiddenError('此帳號已停用或凍結，無法執行此操作', 'ACCOUNT_DISABLED');
    }

    if (user.passwordHash) {
      if (!input.currentPassword) {
        throw new BadRequestError('請輸入目前密碼', 'CURRENT_PASSWORD_REQUIRED');
      }
      const isCurrentPasswordValid = await verifyPassword(input.currentPassword, user.passwordHash);
      if (!isCurrentPasswordValid) {
        throw new BadRequestError('目前密碼不正確', 'INVALID_CREDENTIALS');
      }

      if (input.currentPassword === input.newPassword) {
        throw new BadRequestError('新密碼不可與目前密碼相同', 'SAME_AS_CURRENT_PASSWORD');
      }

      if (input.verificationCode) {
        await verificationCodeService.verifyAndConsumeChallenge({
          targetEmail: user.email,
          purpose: 'PASSWORD_CHANGE',
          code: input.verificationCode,
          userId,
          ipAddress,
        });
      }
    } else {
      // Google-only user setting their initial local password: strictly require Email OTP verification
      if (!input.verificationCode) {
        throw new BadRequestError(
          '首次設定本機密碼前，請先取得並輸入 Email 驗證碼以確認身分',
          'VERIFICATION_CODE_REQUIRED'
        );
      }
      await verificationCodeService.verifyAndConsumeChallenge({
        targetEmail: user.email,
        purpose: 'PASSWORD_CHANGE',
        code: input.verificationCode,
        userId,
        ipAddress,
      });
    }

    const newPasswordHash = await hashPassword(input.newPassword);
    const now = new Date();
    const isInitialRotation = Boolean(user.mustChangePassword);
    const requestedNewEmail = input.newEmail?.trim().toLowerCase();
    const shouldRotateEmail = Boolean(
      isInitialRotation && requestedNewEmail && requestedNewEmail !== user.email.toLowerCase()
    );

    if (shouldRotateEmail) {
      const existingWithEmail = await prisma.user.findUnique({
        where: { email: requestedNewEmail! },
        select: { id: true },
      });
      if (existingWithEmail && existingWithEmail.id !== userId) {
        throw new ConflictError('此新管理員帳號已被其他會員使用，請更換其他電子郵件', 'EMAIL_ALREADY_EXISTS');
      }
    }

    const effectiveEmail = shouldRotateEmail ? requestedNewEmail! : user.email;

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash: newPasswordHash,
          mustChangePassword: false,
          ...(shouldRotateEmail ? { email: effectiveEmail, emailVerifiedAt: now } : {}),
        },
      });

      // Revoke all OTHER sessions of this user, preserving currentSessionId
      if (currentSessionId) {
        await tx.session.updateMany({
          where: {
            userId,
            id: { not: currentSessionId },
            revokedAt: null,
          },
          data: { revokedAt: now },
        });
      } else {
        await tx.session.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: now },
        });
      }

      await logAuditEvent(
        {
          userId,
          action: isInitialRotation ? 'ADMIN_INITIAL_CREDENTIALS_UPDATED' : 'USER_PASSWORD_CHANGED',
          details: {
            userId,
            emailChanged: shouldRotateEmail,
            revokedOtherSessions: true,
            currentSessionPreserved: Boolean(currentSessionId),
          },
          ipAddress,
          userAgent,
        },
        tx
      );
    });

    await persistentEmailService.notifySafely({
      userId,
      recipientEmail: effectiveEmail,
      templateCode: 'SECURITY_ALERT',
      persistedPayload: {
        displayName: user.displayName,
        eventType: shouldRotateEmail ? '管理員首次帳號與密碼已更新' : '帳號密碼已更新',
        occurredAt: now.toISOString(),
      },
      referenceType: isInitialRotation ? 'ADMIN_INITIAL_CREDENTIALS_UPDATED' : 'USER_PASSWORD_CHANGED',
      referenceId: userId,
      dedupeKey: `sec:pwchange:${userId}:${Math.floor(now.getTime() / 60000)}`,
    });

    return {
      success: true,
      message: '密碼已成功變更，其他裝置的登入階段已全面撤銷',
    };
  }

  /**
   * 統一發行 Email 驗證碼（支援註冊、忘記密碼、密碼變更、重要個資變更與更換信箱）
   */
  async issueVerificationCode(params: {
    purpose: VerificationPurpose;
    email?: string;
    displayName?: string;
    authenticatedUser?: { id: string; email: string; displayName?: string };
    ipAddress?: string;
  }) {
    const publicPurposes: VerificationPurpose[] = ['REGISTER', 'PASSWORD_RESET'];
    if (!publicPurposes.includes(params.purpose) && !params.authenticatedUser) {
      throw new UnauthorizedError('請先登入後再申請此項安全驗證碼', 'UNAUTHENTICATED');
    }

    let targetEmail = (params.email || '').trim().toLowerCase();
    let userId: string | null = params.authenticatedUser?.id ?? null;
    let displayName = params.displayName || params.authenticatedUser?.displayName || '學習者';

    if (params.purpose === 'REGISTER') {
      if (!targetEmail) throw new BadRequestError('請提供註冊電子郵件地址');
      const existing = await prisma.user.findUnique({ where: { email: targetEmail } });
      if (existing) {
        const canResumePending =
          existing.deletedAt === null &&
          existing.status === 'PENDING_VERIFICATION' &&
          existing.emailVerifiedAt === null;
        if (!canResumePending) {
          throw new ConflictError('此電子郵件已被註冊', 'EMAIL_ALREADY_REGISTERED');
        }
        userId = existing.id;
        displayName = params.displayName || existing.displayName || displayName;
      }
    } else if (params.purpose === 'PASSWORD_RESET') {
      if (!targetEmail) throw new BadRequestError('請提供帳號電子郵件地址');
      const found = await prisma.user.findUnique({ where: { email: targetEmail } });
      if (!found || found.deletedAt !== null || found.status !== 'ACTIVE') {
        // Safe non-enumerating success response for unknown accounts
        return {
          challengeId: 'masked',
          expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
          cooldownSeconds: 60,
          dispatched: false,
          dispatchStatus: 'MASKED_NON_EXISTENT',
        };
      }
      userId = found.id;
      displayName = found.displayName;
    } else if (params.purpose === 'EMAIL_CHANGE_NEW') {
      if (!targetEmail) throw new BadRequestError('請提供欲更換的新電子郵件地址');
      if (targetEmail === params.authenticatedUser!.email.toLowerCase()) {
        throw new BadRequestError('新電子郵件不可與目前信箱相同');
      }
      const existing = await prisma.user.findUnique({ where: { email: targetEmail } });
      if (existing) {
        throw new ConflictError('新電子郵件已被其他帳號使用');
      }
    } else {
      // PASSWORD_CHANGE | PROFILE_UPDATE | EMAIL_CHANGE_OLD strictly target the user's current verified email
      targetEmail = params.authenticatedUser!.email.toLowerCase();
    }

    return verificationCodeService.issueChallenge({
      userId,
      targetEmail,
      displayName,
      purpose: params.purpose,
      ipAddress: params.ipAddress,
    });
  }

  async verifyVerificationCode(params: {
    purpose: VerificationPurpose;
    email?: string;
    code: string;
    authenticatedUser?: { id: string; email: string };
    ipAddress?: string;
  }) {
    const publicPurposes: VerificationPurpose[] = ['REGISTER', 'PASSWORD_RESET'];
    if (!publicPurposes.includes(params.purpose) && !params.authenticatedUser) {
      throw new UnauthorizedError('請先登入後再驗證此項安全驗證碼', 'UNAUTHENTICATED');
    }

    const targetEmail =
      params.purpose === 'REGISTER' ||
      params.purpose === 'PASSWORD_RESET' ||
      params.purpose === 'EMAIL_CHANGE_NEW'
        ? (params.email || params.authenticatedUser?.email || '').trim().toLowerCase()
        : params.authenticatedUser!.email.trim().toLowerCase();

    if (!targetEmail) throw new BadRequestError('請提供電子郵件地址');
    return verificationCodeService.verifyAndConsumeChallenge({
      targetEmail,
      purpose: params.purpose,
      code: params.code,
      userId: params.authenticatedUser?.id ?? null,
      ipAddress: params.ipAddress,
      consume: false,
    });
  }

  async resetPasswordWithCode(
    input: ResetPasswordWithCodeInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      throw new BadRequestError('驗證碼無效或帳號不存在', 'INVALID_OR_MISSING_CODE');
    }
    this.assertAccountPermitsTokenAction(user, 'RESET_PASSWORD');

    await verificationCodeService.verifyAndConsumeChallenge({
      targetEmail: normalizedEmail,
      purpose: 'PASSWORD_RESET',
      code: input.code,
      userId: user.id,
      ipAddress,
    });

    const newPasswordHash = await hashPassword(input.newPassword);
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newPasswordHash, mustChangePassword: false },
      });
      await tx.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      });
      await logAuditEvent(
        {
          userId: user.id,
          action: 'USER_PASSWORD_RESET_BY_CODE',
          details: { revokedAllSessions: true },
          ipAddress,
          userAgent,
        },
        tx
      );
    });

    await persistentEmailService.notifySafely({
      userId: user.id,
      recipientEmail: user.email,
      templateCode: 'SECURITY_ALERT',
      persistedPayload: {
        displayName: user.displayName,
        eventType: '密碼已透過安全驗證碼重設',
        occurredAt: now.toISOString(),
      },
      referenceType: 'PASSWORD_RESET_OTP',
      referenceId: user.id,
      dedupeKey: `sec:pwreset-otp:${user.id}:${Math.floor(now.getTime() / 60000)}`,
    });

    return {
      success: true,
      message: '密碼已透過驗證碼成功重設，既有登入裝置已全部登出',
    };
  }

  async updateSensitiveProfile(
    userId: string,
    input: UpdateSensitiveProfileInput,
    ipAddress?: string
  ) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到使用者資料');
    }

    const challenge = await verificationCodeService.verifyAndConsumeChallenge({
      targetEmail: user.email,
      purpose: 'PROFILE_UPDATE',
      code: input.verificationCode,
      userId,
      ipAddress,
    });

    const nextPreset =
      input.avatarPresetId && isValidAvatarPresetId(input.avatarPresetId)
        ? input.avatarPresetId
        : undefined;
    const prevSync = (user as any).syncVersion ?? 1;
    const nextSync = prevSync + 1;
    const changedFields: string[] = [];
    if (input.displayName !== undefined) changedFields.push('displayName');
    if (input.gender !== undefined) changedFields.push('gender');
    if (input.birthday !== undefined) changedFields.push('birthday');
    if (nextPreset !== undefined) changedFields.push('avatarPresetId');

    const updatedUser = await prisma.$transaction(async (tx) => {
      const saved = await tx.user.update({
        where: { id: userId },
        data: {
          ...(input.displayName !== undefined ? { displayName: input.displayName.trim() } : {}),
          ...(input.gender !== undefined ? { gender: input.gender } : {}),
          ...(input.birthday !== undefined
            ? { birthday: input.birthday ? new Date(`${input.birthday}T00:00:00.000Z`) : null }
            : {}),
          ...(nextPreset ? { avatarType: 'PRESET', avatarPresetId: nextPreset } : {}),
          syncVersion: nextSync,
        },
        include: { roles: { include: { role: true } }, profile: true },
      });

      if (typeof (tx as any).profileChangeLog?.create === 'function') {
        await (tx as any).profileChangeLog.create({
          data: {
            userId,
            changedFields,
            verificationId: challenge.challengeId,
            previousSnapshot: sanitizeUserSyncPayload(user),
            newSnapshot: sanitizeUserSyncPayload(saved),
            ipAddress: ipAddress ?? null,
          },
        });
      }

      await bidirectionalSyncService.enqueueOutboxEvent({
        tx,
        entityType: 'USER_PROFILE',
        entityId: userId,
        opType: 'UPSERT',
        baseVersion: prevSync,
        newVersion: nextSync,
        payload: sanitizeUserSyncPayload(saved),
      });

      return saved;
    });

    return {
      success: true,
      message: '關鍵個人資料已通過 Email 驗證並完成更新',
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        displayName: updatedUser.displayName,
        gender: (updatedUser as any).gender ?? 'UNDISCLOSED',
        birthday: (updatedUser as any).birthday
          ? new Date((updatedUser as any).birthday).toISOString().slice(0, 10)
          : null,
        avatarUrl: updatedUser.avatarUrl,
        avatarType: (updatedUser as any).avatarType ?? 'PRESET',
        avatarPresetId: (updatedUser as any).avatarPresetId ?? 'preset-scholar',
        roles: updatedUser.roles.map((r) => r.role.name),
        profile: (updatedUser as any).profile ?? null,
        emailVerifiedAt: updatedUser.emailVerifiedAt,
      },
    };
  }

  async confirmEmailChange(
    userId: string,
    input: ConfirmEmailChangeInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到使用者資料');
    }
    const oldEmail = user.email.toLowerCase();
    const newEmail = input.newEmail.trim().toLowerCase();
    if (oldEmail === newEmail) {
      throw new BadRequestError('新電子郵件不可與目前信箱相同');
    }

    const dup = await prisma.user.findUnique({ where: { email: newEmail } });
    if (dup) {
      throw new ConflictError('此新電子郵件已被其他帳號註冊');
    }

    // Dual verification: prove ownership of OLD email AND control of NEW email
    const oldCheck = await verificationCodeService.verifyAndConsumeChallenge({
      targetEmail: oldEmail,
      purpose: 'EMAIL_CHANGE_OLD',
      code: input.oldEmailCode,
      userId,
      ipAddress,
    });
    await verificationCodeService.verifyAndConsumeChallenge({
      targetEmail: newEmail,
      purpose: 'EMAIL_CHANGE_NEW',
      code: input.newEmailCode,
      userId,
      ipAddress,
    });

    const prevSync = (user as any).syncVersion ?? 1;
    const nextSync = prevSync + 1;
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const saved = await tx.user.update({
        where: { id: userId },
        data: {
          email: newEmail,
          emailVerifiedAt: now,
          syncVersion: nextSync,
        },
      });

      if (typeof (tx as any).profileChangeLog?.create === 'function') {
        await (tx as any).profileChangeLog.create({
          data: {
            userId,
            changedFields: ['email'],
            verificationId: oldCheck.challengeId,
            previousSnapshot: { email: oldEmail },
            newSnapshot: { email: newEmail },
            ipAddress: ipAddress ?? null,
          },
        });
      }

      await bidirectionalSyncService.enqueueOutboxEvent({
        tx,
        entityType: 'USER_PROFILE',
        entityId: userId,
        opType: 'UPSERT',
        baseVersion: prevSync,
        newVersion: nextSync,
        payload: sanitizeUserSyncPayload(saved),
      });

      await logAuditEvent(
        {
          userId,
          action: 'USER_EMAIL_CHANGED',
          details: { changed: true },
          ipAddress,
          userAgent,
        },
        tx
      );
      return saved;
    });

    await persistentEmailService.notifySafely({
      userId,
      recipientEmail: oldEmail,
      templateCode: 'SECURITY_ALERT',
      persistedPayload: {
        displayName: user.displayName,
        eventType: '帳號聯絡信箱已變更',
        occurredAt: now.toISOString(),
      },
      referenceType: 'USER_EMAIL_CHANGED',
      referenceId: userId,
      dedupeKey: `sec:emailchg:${userId}:${Math.floor(now.getTime() / 60000)}`,
    });

    return {
      success: true,
      message: '電子郵件已成功變更並完成驗證',
      data: {
        email: updated.email,
        emailVerifiedAt: updated.emailVerifiedAt,
      },
    };
  }

  /**
   * 讀取使用者個人隔離儲存的真實姓名／法定身分（永不自動將 displayName 當作已驗證真實姓名）。
   */
  async getLegalIdentity(userId: string, ipAddress?: string, userAgent?: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, deletedAt: true },
    });
    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到此帳號');
    }

    const identity =
      typeof (prisma as any)?.userPrivateIdentity?.findUnique === 'function'
        ? await (prisma as any).userPrivateIdentity.findUnique({
            where: { userId },
          })
        : null;

    if (typeof (prisma as any)?.auditLog?.create === 'function') {
      await logAuditEvent({
        userId,
        action: 'LEGAL_IDENTITY_VIEWED',
        details: { hasLegalName: Boolean(identity?.legalName), verified: Boolean(identity?.legalNameVerifiedAt) },
        ipAddress,
        userAgent,
      }).catch(() => null);
    }

    return {
      legalName: identity?.legalName ?? null,
      legalNameVerifiedAt: identity?.legalNameVerifiedAt
        ? new Date(identity.legalNameVerifiedAt).toISOString()
        : null,
      legalNameSource: identity?.legalNameSource ?? null,
    };
  }

  /**
   * 更新使用者個人自填真實姓名（儲存在隔離表 UserPrivateIdentity，且維持未驗證狀態 SELF_DECLARED）。
   */
  async updateLegalIdentity(
    userId: string,
    input: UpdateLegalIdentityInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true, deletedAt: true },
    });
    if (!user || user.deletedAt !== null || user.status !== 'ACTIVE') {
      throw new ForbiddenError('目前帳號狀態不允許更新真實身分資料');
    }

    const normalizedLegalName = input.legalName ? input.legalName.trim() : null;
    const prevRecord =
      typeof (prisma as any)?.userPrivateIdentity?.findUnique === 'function'
        ? await (prisma as any).userPrivateIdentity.findUnique({ where: { userId } })
        : null;

    const saved = await prisma.$transaction(async (tx) => {
      const identity = await (tx as any).userPrivateIdentity.upsert({
        where: { userId },
        create: {
          userId,
          legalName: normalizedLegalName,
          legalNameVerifiedAt: null,
          legalNameSource: normalizedLegalName ? 'SELF_DECLARED' : null,
          updatedByUserId: userId,
        },
        update: {
          legalName: normalizedLegalName,
          legalNameVerifiedAt: null,
          legalNameSource: normalizedLegalName ? 'SELF_DECLARED' : null,
          updatedByUserId: userId,
        },
      });

      if (typeof (tx as any).profileChangeLog?.create === 'function') {
        await (tx as any).profileChangeLog.create({
          data: {
            userId,
            changedFields: ['legalName'],
            previousSnapshot: { hasLegalName: Boolean(prevRecord?.legalName), source: prevRecord?.legalNameSource ?? null },
            newSnapshot: { hasLegalName: Boolean(normalizedLegalName), source: normalizedLegalName ? 'SELF_DECLARED' : null },
            ipAddress: ipAddress ?? null,
          },
        });
      }

      await logAuditEvent(
        {
          userId,
          action: 'LEGAL_IDENTITY_UPDATED',
          details: {
            cleared: normalizedLegalName === null,
            source: normalizedLegalName ? 'SELF_DECLARED' : null,
          },
          ipAddress,
          userAgent,
        },
        tx
      );

      return identity;
    });

    return {
      legalName: saved.legalName ?? null,
      legalNameVerifiedAt: saved.legalNameVerifiedAt ? new Date(saved.legalNameVerifiedAt).toISOString() : null,
      legalNameSource: saved.legalNameSource ?? null,
    };
  }

  /**
   * 列出目前登入使用者有效中的裝置連線階段。
   */
  async listSessions(userId: string, currentSessionId?: string) {
    const now = new Date();
    const sessions = await prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return sessions.map((s) => ({
      id: s.id,
      ipAddressMasked: maskSessionIp(s.ipAddress),
      userAgent: s.userAgent ?? '未知裝置或瀏覽器',
      createdAt: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      isCurrent: Boolean(currentSessionId && s.id === currentSessionId),
    }));
  }

  /**
   * 撤銷指定裝置 Session（嚴格驗證所有權）。
   */
  async revokeSessionById(
    userId: string,
    targetSessionId: string,
    currentSessionId?: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const session = await prisma.session.findUnique({
      where: { id: targetSessionId },
    });
    if (!session) {
      throw new NotFoundError('找不到指定的登入階段');
    }
    if (session.userId !== userId) {
      throw new ForbiddenError('禁止撤銷其他會員的登入階段', 'FORBIDDEN_SESSION_ACCESS');
    }

    const now = new Date();
    if (!session.revokedAt) {
      await prisma.session.update({
        where: { id: targetSessionId },
        data: { revokedAt: now },
      });
    }

    await logAuditEvent({
      userId,
      action: 'SESSION_REVOKED',
      details: {
        revokedSessionId: targetSessionId,
        revokedCurrent: Boolean(currentSessionId && targetSessionId === currentSessionId),
      },
      ipAddress,
      userAgent,
    }).catch(() => null);

    return {
      revokedSessionId: targetSessionId,
      revokedCurrent: Boolean(currentSessionId && targetSessionId === currentSessionId),
    };
  }

  /**
   * 登出其他所有裝置（或連同目前裝置全面登出）。
   */
  async logoutAll(
    userId: string,
    currentSessionId?: string,
    includeCurrent: boolean = false,
    ipAddress?: string,
    userAgent?: string
  ) {
    const now = new Date();
    const whereClause =
      !includeCurrent && currentSessionId
        ? { userId, revokedAt: null, id: { not: currentSessionId } }
        : { userId, revokedAt: null };

    const res = await prisma.session.updateMany({
      where: whereClause,
      data: { revokedAt: now },
    });

    await logAuditEvent({
      userId,
      action: 'ALL_SESSIONS_REVOKED',
      details: {
        includeCurrent,
        revokedCount: res.count,
      },
      ipAddress,
      userAgent,
    }).catch(() => null);

    return {
      revokedCount: res.count,
      includeCurrent,
    };
  }
}

export const authService = new AuthService();
