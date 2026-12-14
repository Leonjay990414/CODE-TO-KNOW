import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { registerSchema, changePasswordSchema } from '../src/modules/auth/auth.schema.js';
import { detectAvatarMagicType, avatarService } from '../src/modules/students/avatar.service.js';
import {
  assertNoSensitiveSyncFields,
  assertSafeSyncPeer,
  BidirectionalSyncService,
} from '../src/modules/sync/bidirectional-sync.service.js';
import { needsPasswordRehash, verifyPassword } from '../src/utils/password.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { hashToken } from '../src/utils/tokens.js';

describe('CTK Membership Upgrade, Avatar Security & Bidirectional Sync Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('enforces >=9 chars with uppercase, lowercase, digits, optional symbols, and any valid email domain', () => {
    expect(
      registerSchema.safeParse({
        email: 'learner@school.edu.tw',
        password: 'ValidPass9!',
        displayName: '李小明',
        gender: 'MALE',
        birthday: '2004-05-12',
        verificationCode: '123456',
      }).success
    ).toBe(true);

    // Supports flexible real names (2 chars, 5+ chars, indigenous/romanized)
    expect(
      registerSchema.safeParse({
        email: 'user@outlook.com',
        password: 'ValidPass9!',
        displayName: '林白',
        verificationCode: '654321',
      }).success
    ).toBe(true);

    // Rejects registration missing required 6-digit OTP
    expect(
      registerSchema.safeParse({
        email: 'nootp@outlook.com',
        password: 'ValidPass9!',
        displayName: '缺驗證碼',
      }).success
    ).toBe(false);

    // Rejects 8 chars even with mixed case + digit
    expect(
      registerSchema.safeParse({
        email: 'user@gmail.com',
        password: 'Abcdef12',
        displayName: '王大明',
      }).success
    ).toBe(false);

    // Rejects missing uppercase
    expect(
      changePasswordSchema.safeParse({
        currentPassword: 'OldPass123',
        newPassword: 'lowercase99',
      }).success
    ).toBe(false);
  });

  it('detects legacy bcrypt hashes for progressive Argon2id migration', async () => {
    const bcrypt = (await import('bcryptjs')).default;
    const legacyHash = bcrypt.hashSync('LegacyMember2026!', 10);
    expect(needsPasswordRehash(legacyHash)).toBe(true);
    expect(await verifyPassword('LegacyMember2026!', legacyHash)).toBe(true);
  });

  it('validates avatar MIME + Magic Bytes and blocks disguised SVG/executable payloads', async () => {
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    expect(detectAvatarMagicType(validPng)).toEqual({ mime: 'image/png', ext: 'png' });

    const spoofedSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'utf8');
    expect(detectAvatarMagicType(spoofedSvg)).toBeNull();
    await expect(
      avatarService.saveUploadedAvatar({
        userId: 'user-1',
        declaredMime: 'image/png',
        fileBuffer: spoofedSvg,
      })
    ).rejects.toThrow();

    const oversized = Buffer.concat([validPng, Buffer.alloc(2 * 1024 * 1024 + 32)]);
    await expect(
      avatarService.saveUploadedAvatar({
        userId: 'user-1',
        declaredMime: 'image/png',
        fileBuffer: oversized,
      })
    ).rejects.toThrow();
  });

  it('serves avatar presets and protects sensitive profile & sync endpoints with CSRF and RBAC', async () => {
    const app = createApp();
    const presetsRes = await request(app).get('/api/student/avatars/presets');
    expect(presetsRes.status).toBe(200);
    expect(presetsRes.body.data.presets.length).toBeGreaterThanOrEqual(4);

    // Unauthenticated sensitive profile update blocked
    const unauthRes = await request(app)
      .patch('/api/auth/profile/sensitive')
      .set('x-skip-csrf', 'true')
      .send({ displayName: 'New Name', verificationCode: '123456' });
    expect(unauthRes.status).toBe(401);

    // Non-admin rejected from /api/sync/status with 403 RBAC
    vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
      id: 'sess-student-1',
      userId: 'user-student-1',
      tokenHash: hashToken('tok-student-1'),
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
      user: {
        id: 'user-student-1',
        email: 'student@example.edu',
        displayName: 'Student One',
        status: 'ACTIVE',
        deletedAt: null,
        mustChangePassword: false,
        roles: [{ role: { name: 'STUDENT' } }],
      },
    } as any);

    const syncForbiddenRes = await request(app)
      .get('/api/sync/status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-student-1`]);
    expect(syncForbiddenRes.status).toBe(403);

    // Mutating /api/auth/change-email/confirm blocked without CSRF
    const csrfBlockedRes = await request(app)
      .post('/api/auth/change-email/confirm')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-student-1`, `${CSRF_COOKIE_NAME}=good-csrf`])
      .set(CSRF_HEADER_NAME, 'wrong-csrf')
      .send({ newEmail: 'new@example.edu', oldEmailCode: '111111', newEmailCode: '222222' });
    expect(csrfBlockedRes.status).toBe(403);
  });

  it('blocks sensitive credential fields and production peer writes in BidirectionalSyncService', async () => {
    assertSafeSyncPeer('staging', true);
    expect(() => assertSafeSyncPeer('production', false)).toThrow();
    expect(() =>
      assertNoSensitiveSyncFields({
        id: 'u-1',
        passwordHash: '$2a$12$secret',
      })
    ).toThrow();
    expect(() =>
      assertNoSensitiveSyncFields({
        id: 'u-1',
        nested: { sessionToken: 'abc' },
      })
    ).toThrow();

    const syncSvc = new BidirectionalSyncService();
    vi.spyOn((prisma as any).syncInboxReceipt, 'findUnique').mockResolvedValue(null);
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'user-sync-1',
      email: 'sync@example.edu',
      displayName: '本地原名',
      gender: 'UNDISCLOSED',
      birthday: null,
      avatarUrl: null,
      avatarType: 'PRESET',
      avatarPresetId: 'preset-scholar',
      status: 'ACTIVE',
      emailVerifiedAt: null,
      deletedAt: null,
      syncVersion: 3, // Local moved ahead to v3
    } as any);
    vi.spyOn((prisma as any).syncWatermark, 'upsert').mockResolvedValue({});
    vi.spyOn((prisma as any).syncAuditLog, 'create').mockResolvedValue({});

    const dryRunRes = await syncSvc.processInboundBatch({
      peerEnv: 'staging',
      mode: 'DRY_RUN',
      events: [
        {
          eventId: 'evt_conflict_1',
          sourceEnv: 'staging',
          entityType: 'USER_PROFILE',
          entityId: 'user-sync-1',
          opType: 'UPSERT',
          baseVersion: 1, // Stale base version -> MUST conflict instead of overwrite!
          newVersion: 2,
          payload: { id: 'user-sync-1', displayName: '遠端名稱' },
          createdAt: new Date().toISOString(),
        },
        {
          eventId: 'evt_sec_block_1',
          sourceEnv: 'staging',
          entityType: 'USER_PROFILE',
          entityId: 'user-sync-2',
          opType: 'UPSERT',
          baseVersion: 1,
          newVersion: 2,
          payload: { id: 'user-sync-2', passwordHash: 'leaked' },
          createdAt: new Date().toISOString(),
        },
      ],
    });

    expect(dryRunRes.mode).toBe('DRY_RUN');
    expect(dryRunRes.summary.conflictsDetected).toBe(1);
    expect(dryRunRes.summary.failedCount).toBe(1);
    expect(dryRunRes.diffs[0].action).toBe('WOULD_CONFLICT');
    expect(dryRunRes.diffs[0].conflictFields).toContain('displayName');
    expect(dryRunRes.diffs[1].action).toBe('BLOCKED_SECURITY');
  });

  it('enforces OTP expiry, resend cooldown, max attempts lockout, Argon2id special symbols, Teacher RBAC, and Email client retry/timeout', async () => {
    const { VerificationCodeService } = await import('../src/modules/auth/verification-code.service.js');
    const { hashPassword } = await import('../src/utils/password.js');
    const { StandaloneEmailServiceClient } = await import('../src/services/email-service-client.js');
    const { env } = await import('../src/config/env.js');

    // Special symbols allowed alongside >=9 upper+lower+digit and hashes to native Argon2id
    expect(
      registerSchema.safeParse({
        email: 'faculty@university.edu.tw',
        password: 'Valid#9@Pass!_$%',
        displayName: '陳老師',
        verificationCode: '123456',
      }).success
    ).toBe(true);
    const argonHash = await hashPassword('Valid#9@Pass!_$%');
    expect(argonHash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword('Valid#9@Pass!_$%', argonHash)).toBe(true);

    // Resend cooldown active blocks immediate re-issue when not bypassing cooldown
    const vService = new VerificationCodeService();
    vi.spyOn((prisma as any).verificationChallenge, 'findFirst').mockResolvedValue({
      id: 'ch-recent',
      createdAt: new Date(Date.now() - 10_000),
    });
    await expect(
      vService.issueChallenge({
        targetEmail: 'cooldown@school.edu.tw',
        purpose: 'REGISTER',
      })
    ).rejects.toThrow(/過於頻繁/);

    // Expired OTP rejected cleanly
    vi.spyOn((prisma as any).verificationChallenge, 'findFirst').mockResolvedValue({
      id: 'ch-expired',
      targetEmail: 'expired@school.edu.tw',
      purpose: 'PASSWORD_RESET',
      codeHash: 'deadbeef',
      expiresAt: new Date(Date.now() - 5_000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
    });
    await expect(
      vService.verifyAndConsumeChallenge({
        targetEmail: 'expired@school.edu.tw',
        purpose: 'PASSWORD_RESET',
        code: '123456',
      })
    ).rejects.toThrow(/過期/);

    // Wrong OTP increments attempts and rejects
    const updateSpy = vi.spyOn((prisma as any).verificationChallenge, 'update').mockResolvedValue({});
    vi.spyOn((prisma as any).verificationChallenge, 'findFirst').mockResolvedValue({
      id: 'ch-wrong',
      targetEmail: 'wrong@school.edu.tw',
      purpose: 'PASSWORD_RESET',
      codeHash: 'deadbeef',
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
    });
    await expect(
      vService.verifyAndConsumeChallenge({
        targetEmail: 'wrong@school.edu.tw',
        purpose: 'PASSWORD_RESET',
        code: '999999',
      })
    ).rejects.toThrow();
    expect(updateSpy).toHaveBeenCalled();

    // Max attempts reached locks challenge cleanly
    vi.spyOn((prisma as any).verificationChallenge, 'findFirst').mockResolvedValue({
      id: 'ch-locked',
      targetEmail: 'locked@school.edu.tw',
      purpose: 'PASSWORD_RESET',
      codeHash: 'deadbeef',
      expiresAt: new Date(Date.now() + 60_000),
      attempts: 5,
      maxAttempts: 5,
      usedAt: null,
    });
    await expect(
      vService.verifyAndConsumeChallenge({
        targetEmail: 'locked@school.edu.tw',
        purpose: 'PASSWORD_RESET',
        code: '123456',
      })
    ).rejects.toThrow(/次數已達上限/);

    // TEACHER role rejected with 403 from admin-only /api/sync/status
    vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
      id: 'sess-teacher-1',
      userId: 'user-teacher-1',
      tokenHash: hashToken('tok-teacher-1'),
      expiresAt: new Date(Date.now() + 3600_000),
      revokedAt: null,
      user: {
        id: 'user-teacher-1',
        email: 'teacher@school.edu.tw',
        displayName: 'Teacher One',
        status: 'ACTIVE',
        deletedAt: null,
        mustChangePassword: false,
        roles: [{ role: { name: 'TEACHER' } }],
      },
    } as any);
    const app = createApp();
    const teacherSyncRes = await request(app)
      .get('/api/sync/status')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=tok-teacher-1`]);
    expect(teacherSyncRes.status).toBe(403);

    // StandaloneEmailServiceClient retries 5xx -> succeeds on 2nd attempt, and maps timeout abort cleanly
    const origUrl = env.EMAIL_SERVICE_URL;
    const origKey = env.EMAIL_SERVICE_API_KEY;
    const origFetch = globalThis.fetch;
    try {
      (env as any).EMAIL_SERVICE_URL = 'https://email-service.example.invalid/api';
      (env as any).EMAIL_SERVICE_API_KEY = 'svc-secret-key-for-unit-test-only';
      const client = new StandaloneEmailServiceClient();
      let calls = 0;
      globalThis.fetch = vi.fn(async () => {
        calls += 1;
        if (calls === 1) {
          return new Response(JSON.stringify({ success: false, error: { message: 'Temporary 503' } }), { status: 503 });
        }
        return new Response(JSON.stringify({ success: true, data: { log: { status: 'ACCEPTED_BY_GAS' } } }), { status: 200 });
      }) as any;

      const retryRes = await client.dispatchTemplate(
        {
          recipientEmail: 'qa@school.edu.tw',
          templateCode: 'VERIFICATION_CODE',
          dedupeKey: 'retry-test-1',
          variables: { verificationCode: '123456' },
        },
        { maxAttempts: 2, retryDelayMs: 1 }
      );
      expect(retryRes.ok).toBe(true);
      expect(retryRes.attempts).toBe(2);

      globalThis.fetch = vi.fn((_u, init?: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('The operation was aborted');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        });
      }) as any;

      const timeoutRes = await client.dispatchTemplate(
        {
          recipientEmail: 'qa@school.edu.tw',
          templateCode: 'VERIFICATION_CODE',
          dedupeKey: 'timeout-test-1',
          variables: { verificationCode: '123456' },
        },
        { timeoutMs: 15, maxAttempts: 1, retryDelayMs: 0 }
      );
      expect(timeoutRes.ok).toBe(false);
      expect(timeoutRes.errorCode).toBe('TIMEOUT');
    } finally {
      (env as any).EMAIL_SERVICE_URL = origUrl;
      (env as any).EMAIL_SERVICE_API_KEY = origKey;
      globalThis.fetch = origFetch;
    }
  });

  it('routes PersistentEmailService notifications through standalone EMAIL SERVICE when configured across all categories', async () => {
    const { PersistentEmailService } = await import('../src/services/persistent-email.service.js');
    const { standaloneEmailServiceClient } = await import('../src/services/email-service-client.js');
    const { env } = await import('../src/config/env.js');

    const dispatched: Array<{ templateCode: string; to: string }> = [];
    const dispatchSpy = vi
      .spyOn(standaloneEmailServiceClient, 'dispatchTemplate')
      .mockImplementation(async (input) => {
        dispatched.push({ templateCode: input.templateCode, to: input.recipientEmail });
        return {
          ok: true,
          status: 'ACCEPTED_BY_GAS',
          attempts: 1,
          executionId: 'exec-unified-001',
          httpStatus: 200,
          remainingDailyQuota: 88,
          latencyMs: 18,
          retryable: false,
        };
      });

    const mockPrisma: any = {
      emailTemplate: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      emailNotification: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }) => {
          const { queueItem: queueNested, ...rest } = data;
          return {
            id: 'notif-unified-1',
            ...rest,
            queueItem: queueNested?.create
              ? { id: 'queue-unified-1', maxAttempts: 4, ...queueNested.create }
              : { id: 'queue-unified-1', jobId: 'job-unified-1', maxAttempts: 4 },
          };
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      emailQueue: {
        create: vi.fn().mockImplementation(async ({ data }) => ({
          id: 'queue-unified-1',
          maxAttempts: data.maxAttempts ?? 4,
          ...data,
        })),
        update: vi.fn().mockResolvedValue({}),
      },
      emailDeliveryLog: {
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({}),
      },
      notificationPreference: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    };

    const origUrl = env.EMAIL_SERVICE_URL;
    const origKey = env.EMAIL_SERVICE_API_KEY;
    try {
      (env as any).EMAIL_SERVICE_URL = 'https://email-service.example.invalid/api';
      (env as any).EMAIL_SERVICE_API_KEY = 'svc-secret-key-for-unit-test-only';
      const pes = new PersistentEmailService({ prisma: mockPrisma });
      expect(pes.getProviderName()).toBe('GAS_GMAIL');

      for (const tc of [
        'VERIFY_EMAIL',
        'PASSWORD_RESET',
        'SECURITY_ALERT',
        'TEACHER_APPLICATION_SUBMITTED',
        'TEACHER_REVIEW_RESULT',
        'SYSTEM_ANNOUNCEMENT',
        'EXAM_PRACTICAL_REMINDER',
        'LEARNING_TASK',
      ] as const) {
        const res = await pes.notifySafely({
          userId: 'u-unified-1',
          recipientEmail: 'learner@school.edu.tw',
          templateCode: tc,
          persistedPayload: {
            displayName: '測試會員',
            title: '系統通知',
            summary: '通知測試',
            decision: 'APPROVED',
            schoolName: '示範高中',
            actionPath: '/#hero',
          },
          dedupeKey: `unified:${tc}`,
        });
        expect(res?.status).toBe('SENT_TO_GAS');
        expect(res?.attemptStatus).toBe('ACCEPTED_BY_GAS');
      }

      expect(dispatchSpy).toHaveBeenCalledTimes(8);
      expect(dispatched.map((d) => d.templateCode)).toEqual([
        'VERIFY_EMAIL',
        'PASSWORD_RESET',
        'SECURITY_ALERT',
        'TEACHER_APPLICATION_SUBMITTED',
        'TEACHER_REVIEW_RESULT',
        'SYSTEM_ANNOUNCEMENT',
        'EXAM_PRACTICAL_REMINDER',
        'LEARNING_TASK',
      ]);
    } finally {
      (env as any).EMAIL_SERVICE_URL = origUrl;
      (env as any).EMAIL_SERVICE_API_KEY = origKey;
    }
  });
});
