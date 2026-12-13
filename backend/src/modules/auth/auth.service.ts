import { prisma } from '../../config/database.js';
import { persistentEmailService } from '../../services/persistent-email.service.js';
import { logAuditEvent } from '../../utils/audit.js';
import { recordSecurityEventSafely } from '../../utils/security-events.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import { generateSecureToken, hashToken } from '../../utils/tokens.js';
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
  UpdateProfileInput,
  ChangePasswordInput,
} from './auth.schema.js';

export class AuthService {
  /**
   * Register a new user. Always assigns the STUDENT role, regardless of any user input.
   */
  async register(input: RegisterInput, ipAddress?: string, userAgent?: string) {
    const normalizedEmail = input.email.trim().toLowerCase();

    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      throw new ConflictError('此電子郵件已被註冊');
    }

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
    const rawVerificationToken = generateSecureToken(32);
    const hashedVerificationToken = hashToken(rawVerificationToken);
    const rawSessionToken = generateSecureToken(32);
    const sessionTokenHash = hashToken(rawSessionToken);
    const sessionExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    // Create user, STUDENT role, profile, verification token & initial session atomically
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        displayName: input.displayName.trim(),
        status: 'ACTIVE',
        roles: {
          create: {
            roleId: studentRole.id,
          },
        },
        profile: {
          create: {
            nickname: input.displayName.trim(),
          },
        },
        emailVerificationTokens: {
          create: {
            tokenHash: hashedVerificationToken,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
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
      },
    });

    // Record audit event
    await logAuditEvent({
      userId: user.id,
      action: 'USER_REGISTER',
      details: { email: user.email, roles: ['STUDENT'] },
      ipAddress,
      userAgent,
    });

    // Send verification email strictly via persistent CTK-EMAIL-01 pipeline.
    // Security invariant: NEVER fall back to legacy EmailService (prevents bypassing Staging allowlist, quota & audit controls).
    const persistentVerifyRes = await persistentEmailService.notifySafely({
      userId: user.id,
      recipientEmail: user.email,
      templateCode: 'VERIFY_EMAIL',
      persistedPayload: {
        displayName: user.displayName,
        expiresMinutes: 1440,
      },
      ephemeralVariables: {
        actionPath: `/#verify-email?token=${encodeURIComponent(rawVerificationToken)}`,
      },
      referenceType: 'USER_REGISTER',
      referenceId: user.id,
      dedupeKey: `verify:${user.id}:${hashedVerificationToken.slice(0, 16)}`,
    });
    if (!persistentVerifyRes) {
      console.warn(
        '[AUTH] Persistent verification email dispatch unavailable; legacy EmailService fallback is disabled (fail-closed).'
      );
    }

    return {
      sessionToken: rawSessionToken,
      expiresAt: sessionExpiresAt,
      verificationEmailDispatched:
        persistentVerifyRes?.status === 'SENT_TO_GAS' ||
        persistentVerifyRes?.status === 'QUEUED' ||
        persistentVerifyRes?.status === 'SENDING',
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        roles: user.roles.map((r) => r.role.name),
        status: user.status,
        emailVerifiedAt: user.emailVerifiedAt ?? null,
        mustChangePassword: Boolean((user as { mustChangePassword?: boolean }).mustChangePassword),
      },
      verificationToken: rawVerificationToken,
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

    // Record audit log & security telemetry
    await logAuditEvent({
      userId: user.id,
      action: 'USER_LOGIN',
      details: { sessionId: session.id },
      ipAddress,
      userAgent,
    });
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
        roles: user.roles.map((r) => r.role.name),
        avatarUrl: user.avatarUrl,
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
    const user = await prisma.user.findUnique({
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

    if (!user || user.deletedAt !== null) {
      throw new NotFoundError('找不到使用者資料');
    }

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
      mustChangePassword: Boolean((user as { mustChangePassword?: boolean }).mustChangePassword),
      roles: user.roles.map((r) => r.role.name),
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

    return {
      success: true,
      data: {
        cooldownSeconds: 60,
        deliveryStatus: dispatchResult?.status ?? 'PENDING',
        message: '系統已處理您的驗證信重新寄送請求，請留意您的收件匣與垃圾信件匣。',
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

    const isCurrentPasswordValid = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!isCurrentPasswordValid) {
      throw new BadRequestError('目前密碼不正確', 'INVALID_CREDENTIALS');
    }

    if (input.currentPassword === input.newPassword) {
      throw new BadRequestError('新密碼不可與目前密碼相同', 'SAME_AS_CURRENT_PASSWORD');
    }

    const newPasswordHash = await hashPassword(input.newPassword);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: newPasswordHash, mustChangePassword: false },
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
          action: 'USER_PASSWORD_CHANGED',
          details: {
            userId,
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
      recipientEmail: user.email,
      templateCode: 'SECURITY_ALERT',
      persistedPayload: {
        displayName: user.displayName,
        eventType: '帳號密碼已更新',
        occurredAt: now.toISOString(),
      },
      referenceType: 'USER_PASSWORD_CHANGED',
      referenceId: userId,
      dedupeKey: `sec:pwchange:${userId}:${Math.floor(now.getTime() / 60000)}`,
    });

    return {
      success: true,
      message: '密碼已成功變更，其他裝置的登入階段已全面撤銷',
    };
  }
}

export const authService = new AuthService();
