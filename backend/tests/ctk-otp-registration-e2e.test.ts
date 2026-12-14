import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { authService } from '../src/modules/auth/auth.service.js';
import { verificationCodeService } from '../src/modules/auth/verification-code.service.js';
import { standaloneEmailServiceClient } from '../src/services/email-service-client.js';
import { persistentEmailService, sanitizeNotificationPayload } from '../src/services/persistent-email.service.js';
import { renderOfficialTemplate } from '../src/services/email.templates.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { hashPassword } from '../src/utils/password.js';

function createStatefulAuthMock() {
  const users = new Map<string, any>();
  const challenges = new Map<string, any>();
  const roles = new Map<string, any>([['STUDENT', { id: 'role-student', name: 'STUDENT' }]]);
  const verifyTokensUpdated: any[] = [];
  let seq = 0;

  vi.spyOn(prisma.user, 'findUnique').mockImplementation(async ({ where }: any) => {
    for (const u of users.values()) {
      if ((where.email && u.email === where.email) || (where.id && u.id === where.id)) {
        return u;
      }
    }
    return null;
  });

  vi.spyOn(prisma.role, 'findUnique').mockImplementation(async ({ where }: any) => {
    return roles.get(where.name) ?? null;
  });

  vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(prisma));

  vi.spyOn(prisma.user, 'create').mockImplementation(async ({ data }: any) => {
    if (users.has(data.email)) {
      const dupErr: any = new Error('Unique constraint failed');
      dupErr.code = 'P2002';
      throw dupErr;
    }
    seq += 1;
    const rec = {
      id: `u-otp-${seq}`,
      ...data,
      roles: [{ role: { name: 'STUDENT' } }],
    };
    users.set(rec.email, rec);
    return rec;
  });

  vi.spyOn(prisma.user, 'update').mockImplementation(async ({ where, data }: any) => {
    for (const u of users.values()) {
      if (u.id === where.id) {
        Object.assign(u, data);
        return u;
      }
    }
    return null as any;
  });

  vi.spyOn(prisma.emailVerificationToken, 'updateMany').mockImplementation(async (args: any) => {
    verifyTokensUpdated.push(args);
    return { count: 1 };
  });

  vi.spyOn(prisma.session, 'create').mockImplementation(async ({ data }: any) => ({
    id: `sess-${Date.now()}`,
    ...data,
  }));

  vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'audit-1' } as any);

  vi.spyOn((prisma as any).verificationChallenge, 'findFirst').mockImplementation(async ({ where }: any) => {
    const items = Array.from(challenges.values())
      .filter((c) => {
        if (where.targetEmail && c.targetEmail !== where.targetEmail) return false;
        if (where.purpose && c.purpose !== where.purpose) return false;
        if (where.usedAt === null && c.usedAt !== null) return false;
        if (where.createdAt?.gte && c.createdAt < where.createdAt.gte) return false;
        return true;
      })
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return items[0] ?? null;
  });

  vi.spyOn((prisma as any).verificationChallenge, 'count').mockImplementation(async ({ where }: any) => {
    return Array.from(challenges.values()).filter((c) => {
      if (where.targetEmail && c.targetEmail !== where.targetEmail) return false;
      if (where.purpose && c.purpose !== where.purpose) return false;
      if (where.createdAt?.gte && c.createdAt < where.createdAt.gte) return false;
      return true;
    }).length;
  });

  vi.spyOn((prisma as any).verificationChallenge, 'create').mockImplementation(async ({ data }: any) => {
    seq += 1;
    const ch = {
      id: `ch-${seq}`,
      usedAt: null,
      createdAt: new Date(),
      ...data,
    };
    challenges.set(ch.id, ch);
    return ch;
  });

  vi.spyOn((prisma as any).verificationChallenge, 'update').mockImplementation(async ({ where, data }: any) => {
    const ch = challenges.get(where.id);
    if (!ch) return null;
    if (data.attempts?.increment) ch.attempts += data.attempts.increment;
    if (data.usedAt !== undefined) ch.usedAt = data.usedAt;
    return ch;
  });

  vi.spyOn((prisma as any).verificationChallenge, 'updateMany').mockImplementation(async ({ where, data }: any) => {
    let count = 0;
    for (const ch of challenges.values()) {
      const matchId = !where.id || ch.id === where.id;
      const matchEmail = !where.targetEmail || ch.targetEmail === where.targetEmail;
      const matchPurpose = !where.purpose || ch.purpose === where.purpose;
      const matchUsed = where.usedAt === undefined || ch.usedAt === where.usedAt;
      if (matchId && matchEmail && matchPurpose && matchUsed) {
        if (data.usedAt !== undefined) ch.usedAt = data.usedAt;
        count += 1;
      }
    }
    return { count };
  });

  vi.spyOn((prisma as any).verificationChallenge, 'delete').mockImplementation(async ({ where }: any) => {
    const ch = challenges.get(where.id);
    challenges.delete(where.id);
    return ch;
  });

  return { users, challenges, verifyTokensUpdated };
}

describe('CTK Unified Email OTP Registration, Fallback Safety & Security E2E Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fails closed with 503 EMAIL_SERVICE_NOT_CONFIGURED (never VERIFY_EMAIL fallback) when no real transport is configured', async () => {
    const state = createStatefulAuthMock();
    const notifySpy = vi.spyOn(persistentEmailService, 'notifySafely');
    const origUrl = env.EMAIL_SERVICE_URL;
    const origKey = env.EMAIL_SERVICE_API_KEY;
    try {
      (env as any).EMAIL_SERVICE_URL = undefined;
      (env as any).EMAIL_SERVICE_API_KEY = undefined;
      const app = createApp();
      const res = await request(app)
        .post('/api/auth/verification-codes/issue')
        .set('x-skip-csrf', 'true')
        .send({
          purpose: 'REGISTER',
          email: 'unconfigured@gmail.com',
          displayName: '測試同學',
        });

      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('EMAIL_SERVICE_NOT_CONFIGURED');
      expect(notifySpy).not.toHaveBeenCalled();
      expect(state.challenges.size).toBe(0);
    } finally {
      (env as any).EMAIL_SERVICE_URL = origUrl;
      (env as any).EMAIL_SERVICE_API_KEY = origKey;
    }
  });

  it('supports full OTP issue -> register -> ACTIVE verified Session without duplicate VERIFY_EMAIL, and blocks replay/unverified login', async () => {
    const state = createStatefulAuthMock();
    const dispatchedCalls: Array<Record<string, any>> = [];
    const notifySpy = vi.spyOn(persistentEmailService, 'notifySafely');

    vi.spyOn(standaloneEmailServiceClient, 'isConfigured').mockReturnValue(true);
    vi.spyOn(standaloneEmailServiceClient, 'dispatchTemplate').mockImplementation(async (input) => {
      dispatchedCalls.push(input);
      return {
        ok: true,
        status: 'ACCEPTED_BY_GAS',
        attempts: 1,
        executionId: 'gas_test_001',
        httpStatus: 200,
        remainingDailyQuota: 99,
      };
    });

    const app = createApp();

    // 1. Register WITHOUT OTP rejected cleanly
    const noOtpRes = await request(app)
      .post('/api/auth/register')
      .set('x-skip-csrf', 'true')
      .send({
        email: 'learner.otp@gmail.com',
        password: 'StrongPass9!',
        displayName: '林測試',
      });
    expect(noOtpRes.status).toBe(400);
    expect(state.users.size).toBe(0);

    // 2. Issue OTP via API -> dispatches VERIFICATION_CODE template
    const issueRes = await request(app)
      .post('/api/auth/verification-codes/issue')
      .set('x-skip-csrf', 'true')
      .send({
        purpose: 'REGISTER',
        email: 'learner.otp@gmail.com',
        displayName: '林測試',
      });
    expect(issueRes.status).toBe(200);
    expect(issueRes.body.data.dispatched).toBe(true);
    expect(issueRes.body.data.deliveryStage).toBe('API_ACCEPTED');
    expect(dispatchedCalls).toHaveLength(1);
    expect(dispatchedCalls[0].templateCode).toBe('VERIFICATION_CODE');
    expect(String(dispatchedCalls[0].variables.verificationCode)).toMatch(/^\d{6}$/);
    expect(dispatchedCalls[0].variables.expiresMinutes).toBe(15);
    expect(dispatchedCalls[0].variables.displayName).toBe('林測試');
    expect(dispatchedCalls[0].variables.purposeLabel).toBe('會員註冊信箱驗證');

    const sentOtp = String(dispatchedCalls[0].variables.verificationCode);

    // 3. Wrong OTP fails and increments attempts
    const badOtpRes = await request(app)
      .post('/api/auth/register')
      .set('x-skip-csrf', 'true')
      .send({
        email: 'learner.otp@gmail.com',
        password: 'StrongPass9!',
        displayName: '林測試',
        verificationCode: sentOtp === '000000' ? '111111' : '000000',
      });
    expect(badOtpRes.status).toBe(400);
    expect(badOtpRes.body.error.code).toBe('INVALID_CODE');
    expect(state.users.size).toBe(0);

    // 4. Correct OTP completes registration -> verified ACTIVE user + session cookie, ZERO VERIFY_EMAIL link email
    const regRes = await request(app)
      .post('/api/auth/register')
      .set('x-skip-csrf', 'true')
      .send({
        email: 'learner.otp@gmail.com',
        password: 'StrongPass9!',
        displayName: '林測試',
        verificationCode: sentOtp,
      });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.emailVerified).toBe(true);
    expect(regRes.body.data.verificationEmailDispatched).toBe(false);
    expect(regRes.body.data.user.status).toBe('ACTIVE');
    expect(regRes.body.data.user.emailVerifiedAt).toBeTruthy();
    const cookies = (regRes.headers['set-cookie'] as unknown as string[]) || [];
    expect(cookies.some((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`) && c.includes('HttpOnly'))).toBe(true);
    expect(notifySpy).not.toHaveBeenCalled();

    // 5. Reusing consumed OTP or registering duplicate email rejected
    const dupEmailIssue = await request(app)
      .post('/api/auth/verification-codes/issue')
      .set('x-skip-csrf', 'true')
      .send({ purpose: 'REGISTER', email: 'learner.otp@gmail.com' });
    expect(dupEmailIssue.status).toBe(409);

    const replayRegRes = await request(app)
      .post('/api/auth/register')
      .set('x-skip-csrf', 'true')
      .send({
        email: 'another@gmail.com',
        password: 'StrongPass9!',
        displayName: '冒名測試',
        verificationCode: sentOtp,
      });
    expect(replayRegRes.status).toBe(400);
  });

  it('enforces daily OTP cap (10), handles unreachable Email Service cleanly, activates PENDING_VERIFICATION, and blocks unverified login', async () => {
    const state = createStatefulAuthMock();

    // Daily cap check (10 challenges within 24h)
    vi.spyOn((prisma as any).verificationChallenge, 'findFirst').mockResolvedValue(null);
    vi.spyOn((prisma as any).verificationChallenge, 'count').mockResolvedValue(10);
    await expect(
      verificationCodeService.issueChallenge({
        targetEmail: 'cap@gmail.com',
        purpose: 'REGISTER',
      })
    ).rejects.toMatchObject({ statusCode: 429, code: 'OTP_DAILY_LIMIT_EXCEEDED' });

    // Unreachable Email Service throws 503 and deletes undelivered challenge
    vi.restoreAllMocks();
    const state2 = createStatefulAuthMock();
    vi.spyOn(standaloneEmailServiceClient, 'isConfigured').mockReturnValue(true);
    vi.spyOn(standaloneEmailServiceClient, 'dispatchTemplate').mockResolvedValue({
      ok: false,
      status: 'NETWORK_ERROR',
      attempts: 2,
      errorCode: 'NETWORK_ERROR',
      retryable: true,
    });
    await expect(
      verificationCodeService.issueChallenge({
        targetEmail: 'neterr@gmail.com',
        purpose: 'REGISTER',
      })
    ).rejects.toMatchObject({ statusCode: 503, code: 'NETWORK_ERROR' });
    expect(state2.challenges.size).toBe(0);

    // Pending verification user: blocked on login, allowed to request REGISTER OTP and activate
    const pendingHash = await hashPassword('OldPass123!');
    state2.users.set('pending@gmail.com', {
      id: 'u-pending-1',
      email: 'pending@gmail.com',
      passwordHash: pendingHash,
      displayName: 'Pending Scholar',
      status: 'PENDING_VERIFICATION',
      emailVerifiedAt: null,
      deletedAt: null,
      roles: [{ role: { name: 'STUDENT' } }],
    });

    await expect(
      authService.login({ email: 'pending@gmail.com', password: 'OldPass123!' })
    ).rejects.toMatchObject({ statusCode: 403, code: 'EMAIL_NOT_VERIFIED' });

    let capturedCode = '';
    vi.spyOn(standaloneEmailServiceClient, 'dispatchTemplate').mockImplementation(async (input) => {
      capturedCode = String(input.variables.verificationCode);
      return { ok: true, status: 'ACCEPTED_BY_GAS', attempts: 1 };
    });

    const pendingIssue = await authService.issueVerificationCode({
      purpose: 'REGISTER',
      email: 'pending@gmail.com',
      displayName: 'Activated Scholar',
    });
    expect(pendingIssue.dispatched).toBe(true);
    expect(capturedCode).toMatch(/^\d{6}$/);

    const activated = await authService.register({
      email: 'pending@gmail.com',
      password: 'NewStrongPass9!',
      displayName: 'Activated Scholar',
      verificationCode: capturedCode,
    });
    expect(activated.user.status).toBe('ACTIVE');
    expect(activated.user.emailVerifiedAt).toBeTruthy();
    expect(state2.verifyTokensUpdated.length).toBe(1);
    expect(state.users.size).toBe(0);
  });

  it('renders VERIFICATION_CODE template safely with HTML escaping and strips OTP codes from persisted DB payloads', () => {
    const sanitized = sanitizeNotificationPayload({
      displayName: '測試同學',
      verificationCode: '849201',
      otpCode: '849201',
      expiresMinutes: 15,
    });
    expect(sanitized.verificationCode).toBeUndefined();
    expect(sanitized.otpCode).toBeUndefined();
    expect(sanitized.displayName).toBe('測試同學');

    const rendered = renderOfficialTemplate({
      templateCode: 'VERIFICATION_CODE',
      allowedOrigin: 'https://code-to-know-staging-web.onrender.com',
      variables: {
        displayName: '<script>x</script>學員',
        verificationCode: '849201',
        expiresMinutes: 15,
        purposeLabel: '會員註冊信箱驗證',
      },
    });
    expect(rendered.html).toContain('849201');
    expect(rendered.text).toContain('849201');
    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).toContain('&lt;script&gt;x&lt;/script&gt;');
  });
});
