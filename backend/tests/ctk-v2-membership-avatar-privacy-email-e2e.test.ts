import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  avatarService,
  InMemoryAvatarStorageAdapter,
  SupabaseAvatarStorageAdapter,
} from '../src/modules/students/avatar.service.js';
import { authService } from '../src/modules/auth/auth.service.js';
import { persistentEmailService, PersistentEmailService } from '../src/services/persistent-email.service.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { hashToken } from '../src/utils/tokens.js';

function createValidPngBuffer(): Buffer {
  // 8-byte PNG signature + valid minimum 16+ bytes payload
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('0000000DIHDR00000001000000010802000000', 'utf8'),
  ]);
}

function mockAuthenticatedSession(params: {
  sessionId: string;
  rawToken: string;
  userId: string;
  email?: string;
  displayName?: string;
  roles: string[];
}) {
  vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
    id: params.sessionId,
    userId: params.userId,
    tokenHash: hashToken(params.rawToken),
    expiresAt: new Date(Date.now() + 3600_000),
    revokedAt: null,
    user: {
      id: params.userId,
      email: params.email || `${params.userId}@example.edu`,
      displayName: params.displayName || '測試使用者',
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: new Date(),
      mustChangePassword: false,
      roles: params.roles.map((name) => ({ role: { name } })),
    },
  } as any);
}

describe('CTK 2.0 Full Membership, Avatar Cloud Storage, Legal Privacy, Email D6/D7/D8 & Sessions Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    avatarService.setAdapterForTesting(null);
  });

  afterEach(() => {
    avatarService.setAdapterForTesting(null);
  });

  it('Workstream B: blocks Production Supabase ref and supports Supabase & cross-device InMemory avatar roundtrip without cross-user deletion', async () => {
    expect(() =>
      new SupabaseAvatarStorageAdapter('https://ypibmyfxfhsyfdwxprpi.supabase.co', 'secret-key')
    ).toThrow(/Production Supabase/);

    // Verify Supabase adapter calls /storage/v1/object endpoints with service key ONLY on backend
    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === 'POST') {
        return new Response(JSON.stringify({ Key: 'user-avatars/u-cloud/1.png' }), { status: 200 });
      }
      if (url.includes('/object/authenticated/')) {
        return new Response(createValidPngBuffer(), { status: 200 });
      }
      return new Response('', { status: 200 });
    });
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    try {
      const sbAdapter = new SupabaseAvatarStorageAdapter('https://jgtmtlrckujfkcyoheqy.supabase.co', 'sb-staging-key');
      await sbAdapter.putObject({
        bucket: 'user-avatars',
        key: 'u-cloud/1.png',
        buffer: createValidPngBuffer(),
        mimeType: 'image/png',
      });
      const fetched = await sbAdapter.getObject({ bucket: 'user-avatars', key: 'u-cloud/1.png' });
      expect(fetched).not.toBeNull();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      globalThis.fetch = originalFetch;
    }

    // Verify InMemory adapter upload + cross-device read + previous avatar cleanup + cross-user delete block
    const memAdapter = new InMemoryAvatarStorageAdapter();
    avatarService.setAdapterForTesting(memAdapter);

    const png = createValidPngBuffer();
    const firstUpload = await avatarService.saveUploadedAvatar({
      userId: 'user-a',
      declaredMime: 'image/png',
      fileBuffer: png,
    });
    expect(firstUpload.storageDriver).toBe('IN_MEMORY');

    const readCrossDevice = await avatarService.readAvatarFile(firstUpload.avatarKey);
    expect(readCrossDevice.mime).toBe('image/png');
    expect(readCrossDevice.buffer.equals(png)).toBe(true);

    // Cross-user delete must strictly return false and preserve user-a avatar
    const crossUserDeleted = await avatarService.deletePreviousUserAvatar('user-b', firstUpload.avatarUrl);
    expect(crossUserDeleted).toBe(false);
    expect(memAdapter.listKeys()).toHaveLength(1);

    // Same-user delete succeeds and removes old object
    const selfDeleted = await avatarService.deletePreviousUserAvatar('user-a', firstUpload.avatarUrl);
    expect(selfDeleted).toBe(true);
    expect(memAdapter.listKeys()).toHaveLength(0);
  });

  it('Workstream C: isolates UserPrivateIdentity, blocks forged verification flags, and restricts admin legal-identity endpoint with mandatory AuditLog', async () => {
    const app = createApp();
    const rawToken = 'student-legal-sess-token';
    mockAuthenticatedSession({
      sessionId: 'sess-student-1',
      rawToken,
      userId: 'student-1',
      displayName: '暱稱小丸子',
      roles: ['STUDENT'],
    });

    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'student-1',
      status: 'ACTIVE',
      deletedAt: null,
      displayName: '暱稱小丸子',
    } as any);

    const mockIdentityStore = new Map<string, any>();
    (prisma as any).userPrivateIdentity = {
      findUnique: vi.fn(async ({ where }: any) => mockIdentityStore.get(where.userId) ?? null),
    };
    const auditCreates: any[] = [];
    vi.spyOn(prisma.auditLog, 'create').mockImplementation(async ({ data }: any) => {
      auditCreates.push(data);
      return data;
    });

    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) =>
      cb({
        userPrivateIdentity: {
          upsert: vi.fn(async ({ where, create, update }: any) => {
            const existing = mockIdentityStore.get(where.userId);
            const next = existing ? { ...existing, ...update, updatedAt: new Date() } : { id: 'upi-1', ...create, createdAt: new Date(), updatedAt: new Date() };
            mockIdentityStore.set(where.userId, next);
            return next;
          }),
        },
        profileChangeLog: { create: vi.fn(async () => ({})) },
        auditLog: {
          create: vi.fn(async ({ data }: any) => {
            auditCreates.push(data);
            return data;
          }),
        },
      })
    );

    const csrfToken = 'csrf-legal-test';

    // Forged verification timestamp MUST be rejected (403)
    const forgedRes = await request(app)
      .patch('/api/auth/identity/legal')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${rawToken}`, `${CSRF_COOKIE_NAME}=${csrfToken}`])
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({ legalName: '王小明', legalNameVerifiedAt: new Date().toISOString() });
    expect(forgedRes.status).toBe(403);

    // Owner updates self-declared legalName -> isolated, remains unverified SELF_DECLARED
    const updateRes = await request(app)
      .patch('/api/auth/identity/legal')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${rawToken}`, `${CSRF_COOKIE_NAME}=${csrfToken}`])
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({ legalName: '王小明' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.legalName).toBe('王小明');
    expect(updateRes.body.data.legalNameVerifiedAt).toBeNull();
    expect(updateRes.body.data.legalNameSource).toBe('SELF_DECLARED');

    // Student & System Operator CANNOT access admin legal-identity endpoint
    const studentAdminRes = await request(app)
      .get('/api/admin/users/00000000-0000-4000-8000-000000000001/legal-identity')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${rawToken}`]);
    expect(studentAdminRes.status).toBe(403);

    const opsToken = 'ops-legal-token';
    mockAuthenticatedSession({
      sessionId: 'sess-ops-1',
      rawToken: opsToken,
      userId: 'ops-1',
      roles: ['SYSTEM_OPERATOR'],
    });
    const opsAdminRes = await request(app)
      .get('/api/admin/users/00000000-0000-4000-8000-000000000001/legal-identity')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${opsToken}`]);
    expect(opsAdminRes.status).toBe(403);

    // PLATFORM_ADMIN CAN read legal identity with mandatory AuditLog
    const adminToken = 'admin-legal-token';
    mockAuthenticatedSession({
      sessionId: 'sess-admin-1',
      rawToken: adminToken,
      userId: 'admin-1',
      roles: ['PLATFORM_ADMIN'],
    });
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: '00000000-0000-4000-8000-000000000001',
      displayName: '公開暱稱',
      deletedAt: null,
      privateIdentity: {
        legalName: '王小明',
        legalNameVerifiedAt: null,
        legalNameSource: 'SELF_DECLARED',
        updatedAt: new Date(),
      },
    } as any);

    const adminRes = await request(app)
      .get('/api/admin/users/00000000-0000-4000-8000-000000000001/legal-identity')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${adminToken}`]);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.legalName).toBe('王小明');
    expect(auditCreates.some((a) => a.action === 'ADMIN_LEGAL_IDENTITY_VIEWED')).toBe(true);
  });

  it('Workstream D6: revokes orphan verification and reset tokens whenever email dispatch fails or is suppressed', async () => {
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'user-orphan-1',
      email: 'orphan@example.edu',
      displayName: '待驗證學員',
      status: 'PENDING_VERIFICATION',
      deletedAt: null,
      emailVerifiedAt: null,
    } as any);
    vi.spyOn(prisma.emailVerificationToken, 'findMany').mockResolvedValue([]);
    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) =>
      cb({
        emailVerificationToken: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          create: vi.fn().mockResolvedValue({ id: 'evt-1' }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
      })
    );
    const revokeEvtSpy = vi
      .spyOn(prisma.emailVerificationToken, 'updateMany')
      .mockResolvedValue({ count: 1 } as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'aud-1' } as any);
    vi.spyOn(persistentEmailService, 'notifySafely').mockResolvedValue({
      notificationId: 'n-suppressed',
      idempotentHit: false,
      status: 'SUPPRESSED',
      suppressedReason: 'STAGING_ALLOWLIST_BLOCKED',
    });

    const resendRes = await authService.resendVerificationEmail('user-orphan-1');
    expect(resendRes.data.dispatched).toBe(false);
    expect(resendRes.data.tokenRevoked).toBe(true);
    expect(resendRes.data.deliveryStatus).toBe('SUPPRESSED');
    expect(revokeEvtSpy).toHaveBeenCalledTimes(1);

    // Password reset orphan token revocation when notifySafely returns FAILED
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'user-orphan-2',
      email: 'reset@example.edu',
      displayName: '忘記密碼測試者',
      status: 'ACTIVE',
      deletedAt: null,
    } as any);
    const resetRevokeSpy = vi
      .spyOn(prisma.passwordResetToken, 'updateMany')
      .mockResolvedValue({ count: 1 } as any);
    vi.spyOn(prisma.passwordResetToken, 'create').mockResolvedValue({ id: 'prt-1' } as any);
    vi.spyOn(persistentEmailService, 'notifySafely').mockResolvedValue({
      notificationId: 'n-failed',
      idempotentHit: false,
      status: 'FAILED',
      attemptStatus: 'FAILED',
    });

    const forgotRes = await authService.requestPasswordReset('reset@example.edu');
    expect(forgotRes.success).toBe(true);
    // Called once before create, and once to revoke the orphan token after dispatch FAILED
    expect(resetRevokeSpy).toHaveBeenCalledTimes(2);
  });

  it('Workstream D7 & D8: prevents overlapping processDueQueue duplicate sends and surfaces explicit deliveryStageLabel', async () => {
    const notifications = new Map<string, any>([
      [
        'notif-q-1',
        {
          id: 'notif-q-1',
          templateCode: 'SYSTEM_ANNOUNCEMENT',
          category: 'SYSTEM_ANNOUNCEMENT',
          isMandatory: false,
          recipientEmail: 'learner@example.edu',
          subject: '公告通知',
          payloadJson: { title: '公告通知', summary: '內容' },
          status: 'QUEUED',
        },
      ],
    ]);
    const queues = new Map<string, any>([
      [
        'queue-1',
        {
          id: 'queue-1',
          notificationId: 'notif-q-1',
          jobId: 'job-mutex-1',
          priority: 50,
          status: 'QUEUED',
          attempts: 0,
          maxAttempts: 3,
          nextRetryAt: new Date(Date.now() - 1000),
          lockedAt: null,
          lockedBy: null,
        },
      ],
    ]);
    const deliveryLogs: any[] = [
      {
        id: 'log-1',
        status: 'ACCEPTED_BY_GAS',
        notification: { id: 'n1', status: 'SENT_TO_GAS' },
      },
    ];

    const mockPrisma: any = {
      notificationPreference: { findUnique: vi.fn(async () => null) },
      emailNotification: {
        update: vi.fn(async ({ where, data }: any) => {
          const next = { ...notifications.get(where.id), ...data };
          notifications.set(where.id, next);
          return next;
        }),
      },
      emailQueue: {
        findMany: vi.fn(async ({ where }: any) => {
          if (where.status === 'LOCKED') return [];
          return [...queues.values()]
            .filter((q) => ['QUEUED', 'RETRYING'].includes(q.status))
            .map((q) => ({ ...q, notification: notifications.get(q.notificationId) }));
        }),
        updateMany: vi.fn(async ({ where, data }: any) => {
          const item = queues.get(where.id);
          if (!item || !where.status?.in?.includes(item.status)) {
            return { count: 0 };
          }
          queues.set(where.id, { ...item, ...data });
          return { count: 1 };
        }),
        update: vi.fn(async ({ where, data }: any) => {
          const next = { ...queues.get(where.id), ...data };
          queues.set(where.id, next);
          return next;
        }),
      },
      emailDeliveryLog: {
        create: vi.fn(async ({ data }: any) => {
          deliveryLogs.push(data);
          return data;
        }),
        findMany: vi.fn(async () => deliveryLogs),
        count: vi.fn(async () => deliveryLogs.length),
      },
    };

    const sendCalls: string[] = [];
    const customProvider: any = {
      sendTemplate: vi.fn(),
      sendVerificationEmail: vi.fn(async () => true),
      sendPasswordResetEmail: vi.fn(async () => true),
    };
    // Simulate a slow local ConsoleEmailProvider-compatible mock
    const svc = new PersistentEmailService({ prisma: mockPrisma, provider: customProvider });
    (svc as any).dispatchQueueRecord = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 20));
      sendCalls.push('sent');
      return { notificationId: 'notif-q-1', idempotentHit: false, status: 'SENT_TO_GAS' };
    });

    const [first, second] = await Promise.all([svc.processDueQueue(10), svc.processDueQueue(10)]);
    expect(first.succeeded + second.succeeded).toBe(1);
    expect(sendCalls).toHaveLength(1);

    const logView = await svc.getAdminDeliveryLogs({});
    expect(logView.logs[0].deliveryStageLabel).toContain('尚未代表收件匣最終送達');
  });

  it('Workstream E: lists user sessions safely, blocks cross-user session revoke IDOR, and supports logout-all keeping current device', async () => {
    const app = createApp();
    const rawToken = 'multi-dev-curr-token';
    mockAuthenticatedSession({
      sessionId: 'sess-current',
      rawToken,
      userId: 'member-1',
      roles: ['STUDENT'],
    });

    vi.spyOn(prisma.session, 'findMany').mockResolvedValue([
      {
        id: 'sess-current',
        ipAddress: '192.168.10.25',
        userAgent: 'Chrome Windows',
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 86400_000),
      },
      {
        id: 'sess-other',
        ipAddress: '10.0.2.15',
        userAgent: 'Safari iOS',
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 86400_000),
      },
    ] as any);

    const listRes = await request(app)
      .get('/api/auth/sessions')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${rawToken}`]);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.sessions).toHaveLength(2);
    expect(listRes.body.data.sessions[0].isCurrent).toBe(true);
    expect(listRes.body.data.sessions[0].ipAddressMasked).toBe('192.168.10.*');

    // Cross-user IDOR attempt
    const csrfToken = 'csrf-sess-test';
    vi.spyOn(prisma.session, 'findUnique').mockImplementation(async ({ where }: any) => {
      if (where?.tokenHash) {
        return {
          id: 'sess-current',
          userId: 'member-1',
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + 3600_000),
          revokedAt: null,
          user: {
            id: 'member-1',
            email: 'member1@example.edu',
            displayName: '測試學員',
            status: 'ACTIVE',
            deletedAt: null,
            emailVerifiedAt: new Date(),
            mustChangePassword: false,
            roles: [{ role: { name: 'STUDENT' } }],
          },
        } as any;
      }
      if (where?.id === 'sess-foreign-user') {
        return {
          id: 'sess-foreign-user',
          userId: 'other-user-99',
          revokedAt: null,
        } as any;
      }
      return null;
    });
    const idorRes = await request(app)
      .delete('/api/auth/sessions/sess-foreign-user')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${rawToken}`, `${CSRF_COOKIE_NAME}=${csrfToken}`])
      .set(CSRF_HEADER_NAME, csrfToken);
    expect(idorRes.status).toBe(403);

    // Logout all other devices while keeping current session
    const updateManySpy = vi.spyOn(prisma.session, 'updateMany').mockResolvedValue({ count: 1 } as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'aud-logout-all' } as any);
    const logoutAllRes = await request(app)
      .post('/api/auth/logout-all')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=${rawToken}`, `${CSRF_COOKIE_NAME}=${csrfToken}`])
      .set(CSRF_HEADER_NAME, csrfToken)
      .send({ includeCurrent: false });
    expect(logoutAllRes.status).toBe(200);
    expect(logoutAllRes.body.data.revokedCount).toBe(1);
    expect(updateManySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'member-1',
          id: { not: 'sess-current' },
        }),
      })
    );
  });
});
