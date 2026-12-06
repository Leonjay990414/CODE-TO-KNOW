import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  PersistentEmailService,
  sanitizeNotificationPayload,
  computeNextRetryDate,
  maskEmailAddress,
} from '../src/services/persistent-email.service.js';
import { GasEmailProvider } from '../src/services/gas-email.provider.js';

const TEST_SECRET = 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210';

function createInMemoryPrismaMock() {
  const notifications = new Map<string, any>();
  const queues = new Map<string, any>();
  const deliveryLogs: any[] = [];
  const preferences = new Map<string, any>();

  const mockPrisma: any = {
    emailTemplate: {
      findUnique: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      upsert: vi.fn(),
    },
    notificationPreference: {
      findUnique: vi.fn(async ({ where }: any) => preferences.get(where.userId) ?? null),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const existing = preferences.get(where.userId);
        const next = existing
          ? { ...existing, ...update, updatedAt: new Date() }
          : { id: `pref-${where.userId}`, ...create, createdAt: new Date(), updatedAt: new Date() };
        preferences.set(where.userId, next);
        return next;
      }),
    },
    emailNotification: {
      findUnique: vi.fn(async ({ where }: any) => {
        for (const item of notifications.values()) {
          if (where.id && item.id === where.id) {
            return { ...item, queueItem: [...queues.values()].find((q) => q.notificationId === item.id) ?? null };
          }
          if (where.dedupeKey && item.dedupeKey === where.dedupeKey) {
            return { ...item, queueItem: [...queues.values()].find((q) => q.notificationId === item.id) ?? null };
          }
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = `notif-${notifications.size + 1}`;
        const { queueItem: queueNested, ...rest } = data;
        const record = {
          id,
          ...rest,
          readAt: null,
          sentAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        notifications.set(id, record);
        let qRecord = null;
        if (queueNested?.create) {
          const qId = `queue-${queues.size + 1}`;
          qRecord = { id: qId, notificationId: id, ...queueNested.create };
          queues.set(qId, qRecord);
        }
        return { ...record, queueItem: qRecord };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const existing = notifications.get(where.id);
        const updated = { ...existing, ...data, updatedAt: new Date() };
        notifications.set(where.id, updated);
        return updated;
      }),
      count: vi.fn(async () => 0),
      findMany: vi.fn(async () => [...notifications.values()]),
    },
    emailQueue: {
      update: vi.fn(async ({ where, data }: any) => {
        const existing = queues.get(where.id);
        const updated = { ...existing, ...data, updatedAt: new Date() };
        queues.set(where.id, updated);
        return updated;
      }),
      count: vi.fn(async () => 0),
      findMany: vi.fn(async () => []),
    },
    emailDeliveryLog: {
      create: vi.fn(async ({ data }: any) => {
        const entry = { id: `log-${deliveryLogs.length + 1}`, ...data, createdAt: new Date() };
        deliveryLogs.push(entry);
        return entry;
      }),
      count: vi.fn(async ({ where }: any) => {
        return deliveryLogs.filter((l) => !where?.status || l.status === where.status).length;
      }),
      findFirst: vi.fn(async () => {
        const withQuota = deliveryLogs.filter((l) => typeof l.remainingDailyQuota === 'number');
        return withQuota.length > 0 ? withQuota[withQuota.length - 1] : null;
      }),
    },
    user: {
      findUnique: vi.fn(async () => null),
    },
  };

  return { mockPrisma, notifications, queues, deliveryLogs, preferences };
}

describe('CTK-EMAIL-01: Persistent Email Queue, Preferences, Quota Reserve & GasEmailProvider', () => {
  let store: ReturnType<typeof createInMemoryPrismaMock>;

  beforeEach(() => {
    store = createInMemoryPrismaMock();
  });

  it('strips plaintext tokens, passwords, secrets, and action URLs before DB persistence', () => {
    const clean = sanitizeNotificationPayload({
      displayName: '王小明',
      rawToken: 'super-secret-token',
      password: 'Password123!',
      actionPath: '/verify-email?token=abc',
      verifyUrl: 'https://example.com/verify?token=abc',
      hmacSecret: TEST_SECRET,
      expiresMinutes: 60,
    });

    expect(clean).toEqual({
      displayName: '王小明',
      expiresMinutes: 60,
    });
    expect(maskEmailAddress('student@example.com')).toBe('st***t@example.com');
  });

  it('computes exponential retry backoff (+1m, +5m, +15m)', () => {
    const base = 1_700_000_000_000;
    expect(computeNextRetryDate(1, base).getTime() - base).toBe(60_000);
    expect(computeNextRetryDate(2, base).getTime() - base).toBe(300_000);
    expect(computeNextRetryDate(3, base).getTime() - base).toBe(900_000);
  });

  it('dispatches via GasEmailProvider, persists SENT_TO_GAS + Append-Only log, and enforces dedupeKey idempotency', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          ok: true,
          status: 'ACCEPTED_BY_GAS',
          executionId: 'gas_exec_001',
          remainingDailyQuota: 98,
        }),
    });

    const provider = new GasEmailProvider({
      webhookUrl: 'https://script.google.com/macros/s/fake-deployment/exec',
      hmacSecret: TEST_SECRET,
      environment: 'staging',
      fetchImpl: fetchMock as any,
    });

    const svc = new PersistentEmailService({
      prisma: store.mockPrisma,
      provider,
      emailEnvironment: 'staging',
      testRecipientAllowlist: 'student@example.com',
    });

    const r1 = await svc.enqueueAndDispatch({
      userId: 'user-1',
      recipientEmail: 'student@example.com',
      templateCode: 'VERIFY_EMAIL',
      persistedPayload: { displayName: '王小明', rawToken: 'MUST_BE_STRIPPED' },
      ephemeralVariables: { actionPath: '/verify-email?token=one-time-token' },
      dedupeKey: 'verify:user-1:token-1',
    });

    expect(r1.idempotentHit).toBe(false);
    expect(r1.status).toBe('SENT_TO_GAS');
    expect(r1.attemptStatus).toBe('ACCEPTED_BY_GAS');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Ensure DB payloadJson never stored rawToken or actionPath
    const storedNotif = store.notifications.get(r1.notificationId);
    expect(JSON.stringify(storedNotif.payloadJson)).not.toContain('MUST_BE_STRIPPED');
    expect(JSON.stringify(storedNotif.payloadJson)).not.toContain('one-time-token');

    // Append-Only delivery log recorded
    expect(store.deliveryLogs).toHaveLength(1);
    expect(store.deliveryLogs[0].status).toBe('ACCEPTED_BY_GAS');
    expect(store.deliveryLogs[0].remainingDailyQuota).toBe(98);

    // Duplicate dedupeKey must be idempotent and NOT call fetch again
    const r2 = await svc.enqueueAndDispatch({
      userId: 'user-1',
      recipientEmail: 'student@example.com',
      templateCode: 'VERIFY_EMAIL',
      persistedPayload: { displayName: '王小明' },
      ephemeralVariables: { actionPath: '/verify-email?token=one-time-token' },
      dedupeKey: 'verify:user-1:token-1',
    });
    expect(r2.idempotentHit).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('suppresses optional announcement when user is muted, while mandatory SECURITY_ALERT bypasses mute', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({ ok: true, status: 'ACCEPTED_BY_GAS', executionId: 'gas_sec_1', remainingDailyQuota: 95 }),
    });
    const provider = new GasEmailProvider({
      webhookUrl: 'https://script.google.com/macros/s/fake-deployment/exec',
      hmacSecret: TEST_SECRET,
      environment: 'staging',
      fetchImpl: fetchMock as any,
    });
    const svc = new PersistentEmailService({
      prisma: store.mockPrisma,
      provider,
      emailEnvironment: 'staging',
      testRecipientAllowlist: 'muted@example.com',
    });

    await svc.updateUserPreferences('user-muted', { isGloballyMuted: true });

    const optRes = await svc.enqueueAndDispatch({
      userId: 'user-muted',
      recipientEmail: 'muted@example.com',
      templateCode: 'SYSTEM_ANNOUNCEMENT',
      persistedPayload: { title: '公告', summary: '內容' },
      dedupeKey: 'ann:1:user-muted',
    });
    expect(optRes.status).toBe('SUPPRESSED');
    expect(optRes.suppressedReason).toBe('USER_GLOBALLY_MUTED');
    expect(fetchMock).toHaveBeenCalledTimes(0);

    const mandRes = await svc.enqueueAndDispatch({
      userId: 'user-muted',
      recipientEmail: 'muted@example.com',
      templateCode: 'SECURITY_ALERT',
      persistedPayload: { displayName: '測試員', eventType: '密碼變更' },
      dedupeKey: 'sec:1:user-muted',
    });
    expect(mandRes.status).toBe('SENT_TO_GAS');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('schedules retry on transient GAS 503 and refuses retry on permanent INVALID_SIGNATURE', async () => {
    // 1. Transient 503 on optional notification -> RETRYING
    const fetch503 = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      text: async () => JSON.stringify({ ok: false, errorCode: 'MAILAPP_TRANSIENT_ERROR', retryable: true }),
    });
    const svc503 = new PersistentEmailService({
      prisma: store.mockPrisma,
      provider: new GasEmailProvider({
        webhookUrl: 'https://script.google.com/macros/s/fake-deployment/exec',
        hmacSecret: TEST_SECRET,
        environment: 'staging',
        fetchImpl: fetch503 as any,
      }),
      emailEnvironment: 'staging',
      testRecipientAllowlist: 'student@example.com',
    });

    const retryRes = await svc503.enqueueAndDispatch({
      userId: 'user-2',
      recipientEmail: 'student@example.com',
      templateCode: 'SYSTEM_ANNOUNCEMENT',
      persistedPayload: { title: '公告', summary: '重試測試' },
      dedupeKey: 'ann:retry:1',
    });
    expect(retryRes.attemptStatus).toBe('RETRY_SCHEDULED');
    expect(retryRes.status).toBe('QUEUED');
    const q1 = [...store.queues.values()][0];
    expect(q1.status).toBe('RETRYING');

    // 2. Permanent INVALID_SIGNATURE -> FAILED, no retry
    const fetchSigErr = vi.fn().mockResolvedValue({
      ok: false,
      status: 200,
      text: async () => JSON.stringify({ ok: false, errorCode: 'INVALID_SIGNATURE', retryable: false }),
    });
    const svcSig = new PersistentEmailService({
      prisma: store.mockPrisma,
      provider: new GasEmailProvider({
        webhookUrl: 'https://script.google.com/macros/s/fake-deployment/exec',
        hmacSecret: TEST_SECRET,
        environment: 'staging',
        fetchImpl: fetchSigErr as any,
      }),
      emailEnvironment: 'staging',
      testRecipientAllowlist: 'student@example.com',
    });

    const sigRes = await svcSig.enqueueAndDispatch({
      userId: 'user-2',
      recipientEmail: 'student@example.com',
      templateCode: 'SYSTEM_ANNOUNCEMENT',
      persistedPayload: { title: '公告', summary: '驗簽失敗測試' },
      dedupeKey: 'ann:sigerr:1',
    });
    expect(sigRes.attemptStatus).toBe('REJECTED_SIGNATURE');
    expect(sigRes.status).toBe('FAILED');
  });

  it('defers optional notification when remainingDailyQuota is within mandatory reserve', async () => {
    store.deliveryLogs.push({
      id: 'log-seed',
      status: 'ACCEPTED_BY_GAS',
      remainingDailyQuota: 10,
      createdAt: new Date(),
    });

    const fetchMock = vi.fn();
    const svc = new PersistentEmailService({
      prisma: store.mockPrisma,
      provider: new GasEmailProvider({
        webhookUrl: 'https://script.google.com/macros/s/fake-deployment/exec',
        hmacSecret: TEST_SECRET,
        environment: 'staging',
        fetchImpl: fetchMock as any,
      }),
      emailEnvironment: 'staging',
      testRecipientAllowlist: 'student@example.com',
      mandatoryReserve: 15,
    });

    const res = await svc.enqueueAndDispatch({
      userId: 'user-3',
      recipientEmail: 'student@example.com',
      templateCode: 'LEARNING_TASK',
      persistedPayload: { title: '每週摘要', summary: '進度回顧' },
      dedupeKey: 'learn:quota:1',
    });

    expect(res.attemptStatus).toBe('QUOTA_EXCEEDED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('enforces backend EMAIL_TEST_RECIPIENT_ALLOWLIST defense-in-depth and suppresses non-allowlisted recipients before GAS dispatch', async () => {
    const { env } = await import('../src/config/env.js');
    const prevAllowlist = env.EMAIL_TEST_RECIPIENT_ALLOWLIST;
    (env as { EMAIL_TEST_RECIPIENT_ALLOWLIST?: string }).EMAIL_TEST_RECIPIENT_ALLOWLIST =
      'allowed.tester@example.com';

    try {
      const fetchMock = vi.fn();
      const svc = new PersistentEmailService({
        prisma: store.mockPrisma,
        provider: new GasEmailProvider({
          webhookUrl: 'https://script.google.com/macros/s/fake-deployment/exec',
          hmacSecret: TEST_SECRET,
          environment: 'staging',
          fetchImpl: fetchMock as any,
        }),
        emailEnvironment: 'staging',
      });

      const blockedRes = await svc.enqueueAndDispatch({
        userId: 'user-outside',
        recipientEmail: 'outside.user@example.com',
        templateCode: 'TEACHER_REVIEW_RESULT',
        persistedPayload: { displayName: '外部使用者', decisionLabel: '審核通過' },
        dedupeKey: 'allowlist:blocked:1',
      });

      expect(blockedRes.status).toBe('SUPPRESSED');
      expect(blockedRes.suppressedReason).toBe('RECIPIENT_NOT_IN_TEST_ALLOWLIST');
      expect(fetchMock).not.toHaveBeenCalled();
      expect(store.deliveryLogs[store.deliveryLogs.length - 1].errorCode).toBe(
        'RECIPIENT_NOT_IN_TEST_ALLOWLIST'
      );
    } finally {
      (env as { EMAIL_TEST_RECIPIENT_ALLOWLIST?: string }).EMAIL_TEST_RECIPIENT_ALLOWLIST =
        prevAllowlist;
    }
  });
});
