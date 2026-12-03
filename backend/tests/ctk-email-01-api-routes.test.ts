import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { persistentEmailService } from '../src/services/persistent-email.service.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';

function mockAuthenticatedSession(roleName: 'STUDENT' | 'TEACHER' | 'ADMIN', userOverrides: Record<string, unknown> = {}) {
  const userId = `user-${roleName.toLowerCase()}-1`;
  vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
    id: `sess-${userId}`,
    userId,
    tokenHash: 'mock-hash',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    revokedAt: null,
    user: {
      id: userId,
      email: `${roleName.toLowerCase()}@example.com`,
      displayName: `測試${roleName}`,
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: null,
      roles: [{ role: { name: roleName } }],
      ...userOverrides,
    },
  } as any);
  return userId;
}

describe('CTK-EMAIL-01: Express Notification, Resend-Verification & Admin Email API Security', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects unauthenticated requests with 401 across user and admin email endpoints', async () => {
    const r1 = await request(app).get('/api/notifications');
    expect(r1.status).toBe(401);

    const r2 = await request(app).get('/api/notifications/preferences');
    expect(r2.status).toBe(401);

    const r3 = await request(app).get('/api/admin/email/status');
    expect(r3.status).toBe(401);

    const r4 = await request(app)
      .post('/api/auth/resend-verification')
      .set('Cookie', [`${CSRF_COOKIE_NAME}=csrf-token-123`])
      .set(CSRF_HEADER_NAME, 'csrf-token-123');
    expect(r4.status).toBe(401);
  });

  it('enforces CSRF double-submit cookie on mutating notification & resend endpoints', async () => {
    mockAuthenticatedSession('STUDENT');

    const rPref = await request(app)
      .patch('/api/notifications/preferences')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-session-token`])
      .send({ emailAnnouncement: false });
    expect(rPref.status).toBe(403);
    expect(rPref.body.error.code).toBe('CSRF_VALIDATION_FAILED');

    const rResend = await request(app)
      .post('/api/auth/resend-verification')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-session-token`]);
    expect(rResend.status).toBe(403);
    expect(rResend.body.error.code).toBe('CSRF_VALIDATION_FAILED');
  });

  it('blocks forged userId (IDOR) in PATCH /api/notifications/preferences via strict Zod schema', async () => {
    mockAuthenticatedSession('STUDENT');

    const res = await request(app)
      .patch('/api/notifications/preferences')
      .set('Cookie', [
        `${SESSION_COOKIE_NAME}=raw-session-token`,
        `${CSRF_COOKIE_NAME}=csrf-valid`,
      ])
      .set(CSRF_HEADER_NAME, 'csrf-valid')
      .send({ userId: 'victim-user-id', emailAnnouncement: false });

    expect(res.status).toBe(400);
  });

  it('enforces RBAC: STUDENT and TEACHER receive 403 on /api/admin/email/*', async () => {
    mockAuthenticatedSession('STUDENT');
    const rStudent = await request(app)
      .get('/api/admin/email/status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-session-token`]);
    expect(rStudent.status).toBe(403);

    vi.restoreAllMocks();
    mockAuthenticatedSession('TEACHER');
    const rTeacher = await request(app)
      .get('/api/admin/email/logs')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-session-token`]);
    expect(rTeacher.status).toBe(403);
  });

  it('allows ADMIN to query /api/admin/email/status without leaking secrets, and blocks non-allowlisted test-send', async () => {
    mockAuthenticatedSession('ADMIN');

    vi.spyOn(persistentEmailService, 'getAdminEmailStatus').mockResolvedValue({
      provider: 'DISABLED',
      gasConfigured: false,
      quotaPolicy: {
        dailySoftLimit: 85,
        mandatoryReserve: 15,
        sentToday: 0,
        failedToday: 0,
        latestRemainingDailyQuota: null,
        quotaObservedAt: null,
      },
      queue: { queued: 0, retrying: 0, deadLetter: 0 },
    });

    const rStatus = await request(app)
      .get('/api/admin/email/status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-session-token`]);
    expect(rStatus.status).toBe(200);
    expect(rStatus.body.success).toBe(true);
    expect(JSON.stringify(rStatus.body)).not.toContain('GAS_HMAC_SECRET');
    expect(JSON.stringify(rStatus.body)).not.toContain('script.google.com');

    // Non-allowlisted external email must be blocked with 403
    const rTestBlocked = await request(app)
      .post('/api/admin/email/test-send')
      .set('Cookie', [
        `${SESSION_COOKIE_NAME}=raw-session-token`,
        `${CSRF_COOKIE_NAME}=csrf-admin`,
      ])
      .set(CSRF_HEADER_NAME, 'csrf-admin')
      .send({ recipientEmail: 'random-stranger@external.example' });
    expect(rTestBlocked.status).toBe(403);
    expect(rTestBlocked.body.error.code).toBe('TEST_RECIPIENT_NOT_ALLOWLISTED');
  });

  it('enforces 60s cooldown and already-verified guard on POST /api/auth/resend-verification', async () => {
    const userId = mockAuthenticatedSession('STUDENT');

    // 1. Already verified -> 400
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: userId,
      email: 'student@example.com',
      displayName: '測試學生',
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: new Date(),
    } as any);

    const rVerified = await request(app)
      .post('/api/auth/resend-verification')
      .set('Cookie', [
        `${SESSION_COOKIE_NAME}=raw-session-token`,
        `${CSRF_COOKIE_NAME}=csrf-ok`,
      ])
      .set(CSRF_HEADER_NAME, 'csrf-ok');
    expect(rVerified.status).toBe(400);
    expect(rVerified.body.error.code).toBe('EMAIL_ALREADY_VERIFIED');

    // 2. Unverified but sent 10s ago -> 429 cooldown
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: userId,
      email: 'student@example.com',
      displayName: '測試學生',
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: null,
    } as any);
    vi.spyOn(prisma.emailVerificationToken, 'findMany').mockResolvedValue([
      { id: 'tok-1', userId, createdAt: new Date(Date.now() - 10_000) },
    ] as any);

    const rCooldown = await request(app)
      .post('/api/auth/resend-verification')
      .set('Cookie', [
        `${SESSION_COOKIE_NAME}=raw-session-token`,
        `${CSRF_COOKIE_NAME}=csrf-ok`,
      ])
      .set(CSRF_HEADER_NAME, 'csrf-ok');
    expect(rCooldown.status).toBe(429);
    expect(rCooldown.body.error.code).toBe('EMAIL_RESEND_COOLDOWN');
  });
});
