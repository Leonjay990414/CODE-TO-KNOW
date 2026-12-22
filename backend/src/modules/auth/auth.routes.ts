import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { ok, fail } from '../../middleware/error.js';
import {
  authenticate,
  CSRF_COOKIE_NAME,
  optionalAuth,
  SESSION_COOKIE_NAME,
  verifyCsrf,
  writeAuditLog,
} from '../../middleware/auth.js';
import { hashPassword, randomOtpCode, randomToken, sha256, verifyPassword } from '../../utils/crypto.js';
import { dispatchZhiqEmail } from '../../utils/email.js';
import { requireRecaptcha } from '../../utils/recaptcha.js';

export const authRoutes = Router();

const oauthStateStore = new Map<string, { codeVerifier: string; nonce: string; createdAt: number }>();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  nickname: z
    .string()
    .min(2)
    .max(30)
    .regex(/^[\u4e00-\u9fa5a-zA-Z0-9_\- ]+$/, '暱稱僅支援中英文、數字、空白與底線'),
  legalName: z.string().min(2).max(60).optional(),
  alternativeNameVerified: z.boolean().optional(),
  requestedRole: z.enum(['LEARNER', 'EDUCATOR']).default('LEARNER'),
  birthDate: z.string().optional(),
  recaptchaToken: z.string().optional(),
});

function isValidLegalName(name?: string, alternativeVerified?: boolean): boolean {
  if (!name) return true;
  if (/^[\u4e00-\u9fa5]{2,4}$/.test(name.trim())) return true;
  return Boolean(alternativeVerified && name.trim().length >= 2);
}

function setSessionCookies(res: any, rawToken: string, csrfToken: string) {
  const isProd = env.NODE_ENV === 'production';
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

authRoutes.get('/recaptcha/status', (req, res) => {
  return ok(req, res, {
    configured: Boolean(env.RECAPTCHA_SECRET_KEY),
    provider: 'google-recaptcha-v3',
    minScore: env.RECAPTCHA_MIN_SCORE,
    status: env.RECAPTCHA_SECRET_KEY ? 'CONFIGURED' : 'NEEDS_USER_ACTION',
  });
});

authRoutes.post('/register', requireRecaptcha('register'), async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return fail(req, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || '輸入格式不正確');
    }

    const { email, password, nickname, legalName, alternativeNameVerified, requestedRole, birthDate } =
      parsed.data;

    if (!isValidLegalName(legalName, alternativeNameVerified)) {
      return fail(
        req,
        res,
        400,
        'INVALID_LEGAL_NAME',
        '法定姓名建議為 2–4 個中文字；若為其他合法姓名請勾選替代驗證確認。'
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await prisma.profile.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return fail(req, res, 409, 'EMAIL_EXISTS', '此電子郵件已被註冊');
    }

    const passwordHash = await hashPassword(password);
    // Educators ALWAYS start as LEARNER + educatorStatus=PENDING until an ADMIN approves
    const educatorStatus = requestedRole === 'EDUCATOR' ? 'PENDING' : 'NONE';

    const profile = await prisma.profile.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        nickname: nickname.trim(),
        legalName: legalName?.trim() || null,
        role: 'LEARNER',
        educatorStatus,
        birthDate: birthDate ? new Date(birthDate) : null,
        preferences: {
          create: {
            dailyGoalMinutes: 30,
            theme: 'light',
          },
        },
      },
    });

    const otp = randomOtpCode();
    await prisma.emailVerificationRequest.create({
      data: {
        profileId: profile.id,
        email: normalizedEmail,
        purpose: 'REGISTER',
        codeHash: sha256(otp),
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });

    const mailResult = await dispatchZhiqEmail({
      profileId: profile.id,
      to: normalizedEmail,
      subject: '知趣 ZHIQ 註冊電子郵件驗證碼',
      text: `您的知趣 ZHIQ 驗證碼為：${otp}（15 分鐘內有效，請勿轉交他人）。`,
      type: 'REGISTER_OTP',
    });

    await writeAuditLog({
      actorId: profile.id,
      action: 'USER_REGISTERED',
      targetType: 'Profile',
      targetId: profile.id,
      details: { requestedRole, educatorStatus },
      ipAddress: req.ip,
    });

    return ok(
      req,
      res,
      {
        profile: {
          id: profile.id,
          email: profile.email,
          nickname: profile.nickname,
          role: profile.role,
          educatorStatus: profile.educatorStatus,
          emailVerified: false,
        },
        emailDispatch: {
          channel: mailResult.channel,
          deliveredToInbox: mailResult.channel !== 'console' && mailResult.sent,
          note: mailResult.note,
        },
      },
      201,
      '註冊成功，請至信箱查收驗證碼完成驗證'
    );
  } catch (err) {
    return next(err);
  }
});

authRoutes.post('/verify-email', async (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      code: z.string().regex(/^\d{6}$/, '請輸入 6 位數字驗證碼'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(req, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || '驗證碼格式錯誤');
    }

    const email = parsed.data.email.trim().toLowerCase();
    const record = await prisma.emailVerificationRequest.findFirst({
      where: {
        email,
        purpose: 'REGISTER',
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      return fail(req, res, 400, 'OTP_EXPIRED_OR_INVALID', '驗證碼無效或已過期');
    }

    if (record.attempts >= record.maxAttempts) {
      return fail(req, res, 429, 'OTP_LOCKED', '驗證失敗次數過多，請重新寄送驗證碼');
    }

    if (sha256(parsed.data.code) !== record.codeHash) {
      await prisma.emailVerificationRequest.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      return fail(req, res, 400, 'OTP_MISMATCH', '驗證碼不正確');
    }

    await prisma.$transaction([
      prisma.emailVerificationRequest.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      }),
      prisma.profile.updateMany({
        where: { email },
        data: { emailVerifiedAt: new Date() },
      }),
    ]);

    return ok(req, res, { email, verified: true }, 200, '電子郵件驗證完成');
  } catch (err) {
    return next(err);
  }
});

authRoutes.post('/resend-verification', requireRecaptcha('resend_verification'), async (req, res, next) => {
  try {
    const schema = z.object({ email: z.string().email() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(req, res, 400, 'VALIDATION_ERROR', 'Email 格式不正確');
    }
    const email = parsed.data.email.trim().toLowerCase();
    const profile = await prisma.profile.findUnique({ where: { email } });

    // Anti-enumeration: always return 200 even if profile does not exist
    if (profile && !profile.emailVerifiedAt) {
      const otp = randomOtpCode();
      await prisma.emailVerificationRequest.create({
        data: {
          profileId: profile.id,
          email,
          purpose: 'REGISTER',
          codeHash: sha256(otp),
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
      await dispatchZhiqEmail({
        profileId: profile.id,
        to: email,
        subject: '知趣 ZHIQ 重新寄送驗證碼',
        text: `您的知趣 ZHIQ 新驗證碼為：${otp}（15 分鐘內有效）。`,
        type: 'REGISTER_OTP_RESEND',
      });
    }

    return ok(req, res, { sent: true }, 200, '若此信箱尚未完成驗證，已重新寄送驗證碼');
  } catch (err) {
    return next(err);
  }
});

authRoutes.post('/login', requireRecaptcha('login'), async (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
      recaptchaToken: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(req, res, 400, 'VALIDATION_ERROR', '請提供有效的 Email 與密碼');
    }

    const email = parsed.data.email.trim().toLowerCase();
    const profile = await prisma.profile.findUnique({
      where: { email },
      include: { preferences: true },
    });

    if (!profile || !profile.passwordHash || !(await verifyPassword(parsed.data.password, profile.passwordHash))) {
      if (profile) {
        await prisma.userSecurityEvent.create({
          data: {
            profileId: profile.id,
            eventType: 'LOGIN_FAILED',
            ipAddress: req.ip || null,
            userAgent: req.headers['user-agent'] || null,
          },
        });
      }
      return fail(req, res, 401, 'INVALID_CREDENTIALS', '帳號或密碼不正確');
    }

    if (!profile.isActive) {
      return fail(req, res, 403, 'ACCOUNT_DISABLED', '帳號已被停用，請聯繫系統管理員');
    }

    const rawToken = randomToken(32);
    const csrfToken = randomToken(16);
    await prisma.userSession.create({
      data: {
        profileId: profile.id,
        tokenHash: sha256(rawToken),
        csrfToken,
        ipAddress: req.ip || null,
        userAgent: req.headers['user-agent'] || null,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.userSecurityEvent.create({
      data: {
        profileId: profile.id,
        eventType: 'LOGIN_SUCCESS',
        ipAddress: req.ip || null,
        userAgent: req.headers['user-agent'] || null,
      },
    });

    setSessionCookies(res, rawToken, csrfToken);

    return ok(req, res, {
      csrfToken,
      profile: {
        id: profile.id,
        email: profile.email,
        nickname: profile.nickname,
        legalName: profile.legalName,
        role: profile.role,
        educatorStatus: profile.educatorStatus,
        mustChangePassword: profile.mustChangePassword,
        emailVerified: Boolean(profile.emailVerifiedAt),
        preferences: profile.preferences,
      },
    });
  } catch (err) {
    return next(err);
  }
});

authRoutes.post('/logout', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    await prisma.userSession.update({
      where: { id: req.auth!.sessionId },
      data: { revokedAt: new Date() },
    });
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });
    return ok(req, res, { loggedOut: true });
  } catch (err) {
    return next(err);
  }
});

authRoutes.get('/session', optionalAuth, async (req, res, next) => {
  try {
    if (!req.auth) {
      return ok(req, res, { authenticated: false, profile: null });
    }
    const profile = await prisma.profile.findUnique({
      where: { id: req.auth.profileId },
      include: { preferences: true },
    });
    if (!profile) return ok(req, res, { authenticated: false, profile: null });
    return ok(req, res, {
      authenticated: true,
      csrfToken: req.auth.csrfToken,
      profile: {
        id: profile.id,
        email: profile.email,
        nickname: profile.nickname,
        legalName: profile.legalName,
        role: profile.role,
        educatorStatus: profile.educatorStatus,
        mustChangePassword: profile.mustChangePassword,
        emailVerified: Boolean(profile.emailVerifiedAt),
        createdAt: profile.createdAt,
        preferences: profile.preferences,
      },
    });
  } catch (err) {
    return next(err);
  }
});

authRoutes.get('/me', authenticate, async (req, res, next) => {
  try {
    const profile = await prisma.profile.findUnique({
      where: { id: req.auth!.profileId },
      include: { preferences: true },
    });
    if (!profile) return fail(req, res, 404, 'NOT_FOUND', '找不到使用者資料');

    return ok(req, res, {
      csrfToken: req.auth!.csrfToken,
      profile: {
        id: profile.id,
        email: profile.email,
        nickname: profile.nickname,
        legalName: profile.legalName,
        role: profile.role,
        educatorStatus: profile.educatorStatus,
        mustChangePassword: profile.mustChangePassword,
        emailVerified: Boolean(profile.emailVerifiedAt),
        createdAt: profile.createdAt,
        preferences: profile.preferences,
      },
    });
  } catch (err) {
    return next(err);
  }
});

authRoutes.post('/change-password', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z
        .string()
        .min(12, '新密碼長度至少需 12 個字元')
        .max(128)
        .refine((v) => /[A-Z]/.test(v), '新密碼須包含大寫英文字母')
        .refine((v) => /[a-z]/.test(v), '新密碼須包含小寫英文字母')
        .refine((v) => /[0-9]/.test(v), '新密碼須包含數字')
        .refine((v) => /[^A-Za-z0-9]/.test(v), '新密碼須包含特殊符號'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(req, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || '密碼格式不符安全要求');
    }

    const { currentPassword, newPassword } = parsed.data;
    if (currentPassword === newPassword) {
      return fail(req, res, 400, 'SAME_PASSWORD', '新密碼不可與目前密碼相同');
    }

    const profile = await prisma.profile.findUnique({ where: { id: req.auth!.profileId } });
    if (!profile || !profile.passwordHash) {
      return fail(req, res, 404, 'NOT_FOUND', '找不到密碼設定資料');
    }

    const valid = await verifyPassword(currentPassword, profile.passwordHash);
    if (!valid) {
      return fail(req, res, 401, 'INVALID_CURRENT_PASSWORD', '目前密碼不正確');
    }

    const nextHash = await hashPassword(newPassword);
    await prisma.$transaction([
      prisma.profile.update({
        where: { id: profile.id },
        data: {
          passwordHash: nextHash,
          mustChangePassword: false,
        },
      }),
      prisma.userSession.updateMany({
        where: {
          profileId: profile.id,
          id: { not: req.auth!.sessionId },
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      }),
      prisma.userSecurityEvent.create({
        data: {
          profileId: profile.id,
          eventType: 'PASSWORD_CHANGED',
          ipAddress: req.ip || null,
          userAgent: req.headers['user-agent'] || null,
        },
      }),
    ]);

    await writeAuditLog({
      actorId: profile.id,
      action: 'USER_PASSWORD_CHANGED',
      targetType: 'Profile',
      targetId: profile.id,
      ipAddress: req.ip,
    });

    return ok(req, res, { changed: true, mustChangePassword: false }, 200, '密碼已安全更新');
  } catch (err) {
    return next(err);
  }
});

authRoutes.patch('/me', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      nickname: z.string().min(2).max(30).optional(),
      dailyGoalMinutes: z.number().int().min(5).max(600).optional(),
      preferredAiModel: z.string().max(100).optional(),
      cookieFunctional: z.boolean().optional(),
      cookieAnalytics: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(req, res, 400, 'VALIDATION_ERROR', '更新資料格式錯誤');
    }

    const { nickname, dailyGoalMinutes, preferredAiModel, cookieFunctional, cookieAnalytics } =
      parsed.data;

    if (nickname) {
      await prisma.profile.update({
        where: { id: req.auth!.profileId },
        data: { nickname: nickname.trim() },
      });
    }

    await prisma.userPreference.upsert({
      where: { profileId: req.auth!.profileId },
      update: {
        ...(dailyGoalMinutes !== undefined ? { dailyGoalMinutes } : {}),
        ...(preferredAiModel !== undefined ? { preferredAiModel } : {}),
        ...(cookieFunctional !== undefined ? { cookieFunctional } : {}),
        ...(cookieAnalytics !== undefined ? { cookieAnalytics, cookieConsentAt: new Date() } : {}),
      },
      create: {
        profileId: req.auth!.profileId,
        dailyGoalMinutes: dailyGoalMinutes ?? 30,
        preferredAiModel: preferredAiModel ?? null,
        cookieFunctional: cookieFunctional ?? true,
        cookieAnalytics: cookieAnalytics ?? false,
        cookieConsentAt: cookieAnalytics !== undefined ? new Date() : null,
      },
    });

    const updated = await prisma.profile.findUnique({
      where: { id: req.auth!.profileId },
      include: { preferences: true },
    });

    return ok(req, res, { profile: updated });
  } catch (err) {
    return next(err);
  }
});

authRoutes.post('/forgot-password', requireRecaptcha('forgot_password'), async (req, res, next) => {
  try {
    const schema = z.object({ email: z.string().email() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', 'Email 格式不正確');

    const email = parsed.data.email.trim().toLowerCase();
    const profile = await prisma.profile.findUnique({ where: { email } });
    if (profile) {
      const token = randomToken(24);
      await prisma.passwordResetRequest.create({
        data: {
          profileId: profile.id,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
      });
      await dispatchZhiqEmail({
        profileId: profile.id,
        to: email,
        subject: '知趣 ZHIQ 密碼重設連結',
        text: `請使用此安全重設代碼完成密碼重設（30 分鐘內有效）：${token}`,
        type: 'PASSWORD_RESET',
      });
    }

    return ok(req, res, { requested: true }, 200, '若該信箱存在，已寄送密碼重設指引');
  } catch (err) {
    return next(err);
  }
});

authRoutes.post('/reset-password', async (req, res, next) => {
  try {
    const schema = z.object({
      token: z.string().min(10),
      newPassword: z.string().min(8).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '重設參數格式錯誤');

    const resetReq = await prisma.passwordResetRequest.findUnique({
      where: { tokenHash: sha256(parsed.data.token) },
    });
    if (!resetReq || resetReq.consumedAt || resetReq.expiresAt < new Date()) {
      return fail(req, res, 400, 'INVALID_RESET_TOKEN', '密碼重設連結無效或已過期');
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    await prisma.$transaction([
      prisma.passwordResetRequest.update({
        where: { id: resetReq.id },
        data: { consumedAt: new Date() },
      }),
      prisma.profile.update({
        where: { id: resetReq.profileId },
        data: { passwordHash },
      }),
      prisma.userSession.updateMany({
        where: { profileId: resetReq.profileId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return ok(req, res, { reset: true }, 200, '密碼已重設，請重新登入');
  } catch (err) {
    return next(err);
  }
});

authRoutes.get('/google', (req, res) => {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return fail(
      req,
      res,
      503,
      'NEEDS_USER_ACTION',
      '尚未設定 GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET，無法啟用 Google OAuth 登入。'
    );
  }

  const state = randomToken(16);
  const codeVerifier = randomToken(32);
  const nonce = randomToken(16);
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  oauthStateStore.set(state, { codeVerifier, nonce, createdAt: Date.now() });

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_CALLBACK_URL,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

authRoutes.get('/google/callback', async (req, res, next) => {
  try {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return fail(req, res, 503, 'NEEDS_USER_ACTION', 'Google OAuth 尚未設定');
    }

    const code = req.query.code as string | undefined;
    const state = req.query.state as string | undefined;
    if (!code || !state || !oauthStateStore.has(state)) {
      return fail(req, res, 400, 'INVALID_OAUTH_STATE', 'OAuth state 驗證失敗');
    }

    const entry = oauthStateStore.get(state)!;
    oauthStateStore.delete(state);

    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        code,
        code_verifier: entry.codeVerifier,
        grant_type: 'authorization_code',
        redirect_uri: env.GOOGLE_CALLBACK_URL,
      }).toString(),
    });

    const tokenData = (await tokenResp.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return fail(req, res, 401, 'OAUTH_EXCHANGE_FAILED', 'Google OAuth 授權碼交換失敗');
    }

    const userResp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const gUser = (await userResp.json()) as { sub?: string; email?: string; name?: string };
    if (!gUser.sub || !gUser.email) {
      return fail(req, res, 401, 'OAUTH_USERINFO_FAILED', '無法取得 Google 帳號資料');
    }

    const email = gUser.email.toLowerCase();
    let oauthAcc = await prisma.oAuthAccount.findUnique({
      where: { provider_providerAccountId: { provider: 'google', providerAccountId: gUser.sub } },
      include: { profile: true },
    });

    let profile = oauthAcc?.profile;
    if (!profile) {
      profile = (await prisma.profile.findUnique({ where: { email } })) || undefined;
      if (!profile) {
        profile = await prisma.profile.create({
          data: {
            email,
            nickname: gUser.name?.slice(0, 30) || email.split('@')[0],
            role: 'LEARNER',
            educatorStatus: 'NONE',
            emailVerifiedAt: new Date(),
            preferences: { create: { dailyGoalMinutes: 30, theme: 'light' } },
          },
        });
      }
      await prisma.oAuthAccount.create({
        data: {
          profileId: profile.id,
          provider: 'google',
          providerAccountId: gUser.sub,
          email,
        },
      });
    }

    const rawToken = randomToken(32);
    const csrfToken = randomToken(16);
    await prisma.userSession.create({
      data: {
        profileId: profile.id,
        tokenHash: sha256(rawToken),
        csrfToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    setSessionCookies(res, rawToken, csrfToken);
    return res.redirect(`${env.FRONTEND_URL}/learning`);
  } catch (err) {
    return next(err);
  }
});
