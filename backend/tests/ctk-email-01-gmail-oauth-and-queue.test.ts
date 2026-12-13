import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import {
  GmailOAuthEmailProvider,
  buildGmailRawMimeMessage,
} from '../src/services/gmail-oauth.provider.js';
import {
  renderOfficialTemplate,
  buildSafeActionUrl,
} from '../src/services/email.templates.js';
import { ALLOWED_EMAIL_TEMPLATE_CODES } from '../src/services/gas-signing.js';
import { PersistentEmailService } from '../src/services/persistent-email.service.js';
import { emailService } from '../src/services/email.service.js';
import { persistentEmailService } from '../src/services/persistent-email.service.js';
import { authService } from '../src/modules/auth/auth.service.js';

const MOCK_ORIGIN = 'https://code-to-know-staging-web.onrender.com';

function createGmailTestConfig(fetchMock: typeof fetch) {
  return {
    clientId: 'test-client-id.apps.googleusercontent.com',
    clientSecret: 'test-oauth-client-secret-value',
    refreshToken: '1//test-refresh-token-value',
    senderEmail: 'codetoknow.notification@gmail.com',
    senderName: 'CODE TO KNOW',
    appBaseUrl: MOCK_ORIGIN,
    environment: 'staging',
    fetchImpl: fetchMock,
  };
}

function decodeBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64').toString('utf8');
}

describe('CTK-EMAIL-01: Gmail API OAuth Provider, 8 Official Templates, Stale Lock Recovery & No Double-Send', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all 8 allowlisted official templates safely with HTML escaping and origin-locked CTA URLs', () => {
    expect(buildSafeActionUrl(MOCK_ORIGIN, 'https://evil.example/steal')).toBeNull();
    expect(buildSafeActionUrl(MOCK_ORIGIN, '//evil.example/steal')).toBeNull();
    expect(buildSafeActionUrl(MOCK_ORIGIN, 'javascript:alert(1)')).toBeNull();
    expect(buildSafeActionUrl(MOCK_ORIGIN, '/#verify-email?token=abc')).toBe(
      `${MOCK_ORIGIN}/#verify-email?token=abc`
    );

    for (const code of ALLOWED_EMAIL_TEMPLATE_CODES) {
      const rendered = renderOfficialTemplate({
        templateCode: code,
        allowedOrigin: MOCK_ORIGIN,
        variables: {
          displayName: '<img src=x onerror=alert(1)>測試同學',
          actionPath:
            code === 'VERIFY_EMAIL'
              ? '/#verify-email?token=tok123'
              : code === 'PASSWORD_RESET'
                ? '/#reset-password?token=rst123'
                : '/',
          eventType: '密碼重設完成',
          schoolName: '國立示範高中',
          subject: '網頁設計丙級',
          decisionLabel: '審核通過',
          reviewNote: '資料完整',
          title: '系統通知測試',
          summary: '請查看最新學習任務',
        },
      });

      expect(rendered.subject.length).toBeGreaterThan(0);
      expect(rendered.text.length).toBeGreaterThan(0);
      expect(rendered.html).toContain('碼上學｜CODE TO KNOW');
      expect(rendered.html.toUpperCase()).not.toContain('CHUANG');
      expect(rendered.text.toUpperCase()).not.toContain('CHUANG');
      expect(rendered.subject.toUpperCase()).not.toContain('CHUANG');
      expect(rendered.html).not.toContain('<img src=x');
      expect(rendered.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
      expect(rendered.html).toContain(MOCK_ORIGIN);
    }
  });

  it('builds valid RFC 2822 multipart/alternative MIME and rejects multi-recipient or CRLF injection', () => {
    const raw = buildGmailRawMimeMessage({
      fromEmail: 'ctk.staging.test@example.com',
      fromName: '碼上學測試',
      toEmail: 'student@example.com',
      subject: '主旨\r\nBcc: evil@example.com',
      textBody: '純文字內容',
      htmlBody: '<p>HTML 內容</p>',
      jobId: 'job-001',
    });

    const decoded = decodeBase64Url(raw);
    expect(decoded).toContain('To: student@example.com');
    expect(decoded).toContain('Content-Type: multipart/alternative;');
    expect(decoded).toContain('X-CTK-Job-Id: job-001');
    expect(decoded).not.toContain('\r\nBcc: evil@example.com');

    expect(() =>
      buildGmailRawMimeMessage({
        fromEmail: 'ctk.staging.test@example.com',
        toEmail: 'a@example.com,b@example.com',
        subject: 'Hi',
        textBody: 'Text',
        htmlBody: '<p>HTML</p>',
        jobId: 'job-002',
      })
    ).toThrow('INVALID_RECIPIENT');
  });

  it('exchanges OAuth refresh token, caches access token across sends, and supports non-sending health check', async () => {
    const fetchMock = vi.fn(async (url: string | URL) => {
      const target = String(url);
      if (target.includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({ access_token: 'ya29.mock-access-token-1', expires_in: 3600 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (target.includes('/users/me/messages/send')) {
        return new Response(
          JSON.stringify({ id: 'gmail-msg-001', threadId: 'thr-001' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (target.includes('/users/me/profile')) {
        return new Response(
          JSON.stringify({ emailAddress: 'ctk.staging.test@example.com', messagesTotal: 10 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not Found', { status: 404 });
    });

    const provider = new GmailOAuthEmailProvider(createGmailTestConfig(fetchMock as unknown as typeof fetch));

    const r1 = await provider.sendTemplate({
      jobId: 'job-gmail-1',
      to: 'student@example.com',
      templateCode: 'VERIFY_EMAIL',
      isMandatory: true,
      category: 'EMAIL_VERIFICATION',
      variables: { displayName: '王小明', actionPath: '/#verify-email?token=secret123', expiresMinutes: 1440 },
    });
    expect(r1.ok).toBe(true);
    expect(r1.executionId).toBe('gmail_gmail-msg-001');

    // Second send reuses cached OAuth token
    const r2 = await provider.sendTemplate({
      jobId: 'job-gmail-2',
      to: 'student@example.com',
      templateCode: 'SECURITY_ALERT',
      isMandatory: true,
      category: 'SECURITY_ALERT',
      variables: { displayName: '王小明', eventType: '密碼已變更' },
    });
    expect(r2.ok).toBe(true);

    const tokenCalls = fetchMock.mock.calls.filter((c) => String(c[0]).includes('oauth2.googleapis.com/token'));
    expect(tokenCalls).toHaveLength(1);

    const health = await provider.checkHealth();
    expect(health.ok).toBe(true);
    expect(health.httpStatus).toBe(200);
  });

  it('refreshes OAuth token once on HTTP 401, classifies 429 quota as retryable, and redacts secrets on error', async () => {
    let sendAttempt = 0;
    const fetchMock = vi.fn(async (url: string | URL) => {
      const target = String(url);
      if (target.includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({ access_token: `ya29.fresh-token-${sendAttempt}`, expires_in: 3600 }),
          { status: 200 }
        );
      }
      sendAttempt += 1;
      if (sendAttempt === 1) {
        return new Response(JSON.stringify({ error: { message: 'Invalid Credentials' } }), { status: 401 });
      }
      return new Response(JSON.stringify({ id: 'gmail-msg-recovered' }), { status: 200 });
    });

    const provider = new GmailOAuthEmailProvider(createGmailTestConfig(fetchMock as unknown as typeof fetch));
    const recovered = await provider.sendTemplate({
      jobId: 'job-401-retry',
      to: 'student@example.com',
      templateCode: 'SYSTEM_ANNOUNCEMENT',
      isMandatory: false,
      category: 'SYSTEM_ANNOUNCEMENT',
      variables: { title: '公告', summary: '內容' },
    });
    expect(recovered.ok).toBe(true);
    expect(recovered.executionId).toBe('gmail_gmail-msg-recovered');

    // 429 quota exceeded + secret redaction check
    const fetch429 = vi.fn(async (url: string | URL) => {
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'ya29.leakedtoken', expires_in: 3600 }), { status: 200 });
      }
      return new Response(
        JSON.stringify({ error: { message: 'Quota exceeded Bearer ya29.leakedtoken refresh_token=1//secret' } }),
        { status: 429 }
      );
    });
    const quotaProvider = new GmailOAuthEmailProvider(createGmailTestConfig(fetch429 as unknown as typeof fetch));
    const quotaRes = await quotaProvider.sendTemplate({
      jobId: 'job-429',
      to: 'student@example.com',
      templateCode: 'LEARNING_TASK',
      isMandatory: false,
      category: 'LEARNING_TASK',
      variables: { title: '任務', summary: '進度' },
    });
    expect(quotaRes.ok).toBe(false);
    expect(quotaRes.status).toBe('QUOTA_EXCEEDED');
    expect(quotaRes.retryable).toBe(true);
    expect(quotaRes.errorMessage).not.toContain('ya29.leakedtoken');
    expect(quotaRes.errorMessage).not.toContain('1//secret');
  });

  it('uses DB-customized EmailTemplate subject and recovers stale LOCKED queue items in processDueQueue()', async () => {
    const notifications = new Map<string, any>();
    const queues = new Map<string, any>();
    const logs: any[] = [];

    // Seed a stale LOCKED queue item (10 minutes ago)
    notifications.set('notif-stale', {
      id: 'notif-stale',
      templateCode: 'SYSTEM_ANNOUNCEMENT',
      category: 'SYSTEM_ANNOUNCEMENT',
      isMandatory: false,
      recipientEmail: 'student@example.com',
      subject: '重試公告',
      payloadJson: { title: '重試公告', summary: '恢復發送' },
      status: 'SENDING',
    });
    queues.set('queue-stale', {
      id: 'queue-stale',
      notificationId: 'notif-stale',
      jobId: 'job-stale-1',
      priority: 50,
      status: 'LOCKED',
      attempts: 1,
      maxAttempts: 3,
      nextRetryAt: new Date(Date.now() - 60_000),
      lockedAt: new Date(Date.now() - 10 * 60_000),
      lockedBy: 'dead-worker',
    });

    const mockPrisma: any = {
      emailTemplate: {
        findUnique: vi.fn(async ({ where }: any) =>
          where.code === 'SYSTEM_ANNOUNCEMENT'
            ? {
                id: 'tpl-db-1',
                code: 'SYSTEM_ANNOUNCEMENT',
                subjectTemplate: '[自訂管理員主旨] 系統公告',
                isActive: true,
              }
            : null
        ),
      },
      notificationPreference: { findUnique: vi.fn(async () => null) },
      emailNotification: {
        findUnique: vi.fn(async () => null),
        create: vi.fn(async ({ data }: any) => {
          const id = `notif-${notifications.size + 1}`;
          const { queueItem, ...rest } = data;
          const rec = { id, ...rest };
          notifications.set(id, rec);
          const qRec = queueItem?.create ? { id: `queue-${queues.size + 1}`, notificationId: id, ...queueItem.create } : null;
          if (qRec) queues.set(qRec.id, qRec);
          return { ...rec, queueItem: qRec };
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const next = { ...notifications.get(where.id), ...data };
          notifications.set(where.id, next);
          return next;
        }),
      },
      emailQueue: {
        findMany: vi.fn(async ({ where }: any) => {
          if (where.status === 'LOCKED') {
            return [...queues.values()]
              .filter((q) => q.status === 'LOCKED' && q.lockedAt && q.lockedAt <= where.lockedAt.lte)
              .map((q) => ({ ...q, notification: notifications.get(q.notificationId) }));
          }
          return [...queues.values()]
            .filter((q) => ['QUEUED', 'RETRYING'].includes(q.status) && q.nextRetryAt <= where.nextRetryAt.lte)
            .map((q) => ({ ...q, notification: notifications.get(q.notificationId) }));
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const next = { ...queues.get(where.id), ...data };
          queues.set(where.id, next);
          return next;
        }),
      },
      emailDeliveryLog: {
        create: vi.fn(async ({ data }: any) => {
          logs.push(data);
          return data;
        }),
        count: vi.fn(async () => 0),
        findFirst: vi.fn(async () => null),
      },
    };

    const fetchMock = vi.fn(async (url: string | URL) => {
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'ya29.ok', expires_in: 3600 }), { status: 200 });
      }
      return new Response(JSON.stringify({ id: 'gmail-msg-custom' }), { status: 200 });
    });

    const provider = new GmailOAuthEmailProvider(createGmailTestConfig(fetchMock as unknown as typeof fetch));
    const svc = new PersistentEmailService({ prisma: mockPrisma, provider });

    // 1. Verify DB custom subject is applied
    const sendRes = await svc.enqueueAndDispatch({
      userId: 'u-1',
      recipientEmail: 'student@example.com',
      templateCode: 'SYSTEM_ANNOUNCEMENT',
      persistedPayload: { title: '公告', summary: '內容' },
      dedupeKey: 'ann:custom-subject:1',
    });
    expect(sendRes.status).toBe('SENT_TO_GAS');
    const createdNotif = notifications.get(sendRes.notificationId);
    expect(createdNotif.subject).toBe('[自訂管理員主旨] 系統公告');
    expect(logs[0].provider).toBe('GMAIL_OAUTH');

    // 2. Verify stale LOCKED item recovery and dispatch
    const sweepRes = await svc.processDueQueue(10);
    expect(sweepRes.recoveredLocks).toBe(1);
    expect(sweepRes.processed).toBe(1);
    expect(sweepRes.succeeded).toBe(1);
    expect(queues.get('queue-stale').status).toBe('COMPLETED');
  });

  it('prevents double email dispatch in authService.requestPasswordReset when persistentEmailService succeeds', async () => {
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'user-no-dup',
      email: 'student@example.com',
      displayName: '測試學生',
      status: 'ACTIVE',
      deletedAt: null,
    } as any);
    vi.spyOn(prisma.passwordResetToken, 'updateMany').mockResolvedValue({ count: 0 } as any);
    vi.spyOn(prisma.passwordResetToken, 'create').mockResolvedValue({ id: 'prt-1' } as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'aud-1' } as any);

    const persistentSpy = vi.spyOn(persistentEmailService, 'notifySafely').mockResolvedValue({
      notificationId: 'notif-1',
      idempotentHit: false,
      status: 'SENT_TO_GAS',
    });
    const legacySpy = vi.spyOn(emailService, 'sendPasswordResetEmail').mockResolvedValue({
      success: true,
      status: 'MOCKED',
      recipientMasked: 'st***t@example.com',
      category: 'password_reset',
      attempts: 1,
      timestamp: Date.now(),
    });

    await authService.requestPasswordReset('student@example.com');

    expect(persistentSpy).toHaveBeenCalledTimes(1);
    expect(legacySpy).toHaveBeenCalledTimes(0);
  });

  it('supports GET /api/notifications/history alias with authentication enforcement', async () => {
    const unauth = await request(app).get('/api/notifications/history');
    expect(unauth.status).toBe(401);

    vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
      id: 'sess-hist',
      userId: 'user-hist-1',
      tokenHash: 'hash',
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
      user: {
        id: 'user-hist-1',
        email: 'hist@example.com',
        displayName: '歷史測試',
        status: 'ACTIVE',
        deletedAt: null,
        emailVerifiedAt: null,
        roles: [{ role: { name: 'STUDENT' } }],
      },
    } as any);

    vi.spyOn(persistentEmailService, 'getUserNotifications').mockResolvedValue({
      notifications: [],
      unreadCount: 0,
      emailVerification: { isVerified: false, verifiedAt: null, emailMasked: 'hi***t@example.com' },
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });

    const authed = await request(app)
      .get('/api/notifications/history')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-token`]);
    expect(authed.status).toBe(200);
    expect(authed.body.success).toBe(true);
  });
});
