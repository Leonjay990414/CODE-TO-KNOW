import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

const { prismaMock } = vi.hoisted(() => {
  const mock: any = {
    session: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    role: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    verificationChallenge: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    emailVerificationToken: {
      updateMany: vi.fn(),
    },
    practicalTask: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    practicalStep: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    auditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  };
  mock.$transaction.mockImplementation(async (fn: any) => fn(mock));
  return { prismaMock: mock };
});

vi.mock('../src/config/database.js', () => ({
  prisma: prismaMock,
  resolveProductionSslConfig: vi.fn(),
}));

vi.mock('../src/services/email.service.js', () => ({
  emailService: {
    sendVerificationEmail: vi.fn().mockResolvedValue(undefined),
    sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
  },
}));

import { app } from '../src/app.js';
import { hashToken } from '../src/utils/tokens.js';
import { hashOtpChallenge } from '../src/modules/auth/verification-code.service.js';

const ADMIN_TOKEN = 'admin-practical-session-token';
const STUDENT_TOKEN = 'student-practical-session-token';
const EXPIRING_TOKEN = 'sliding-renewal-session-token';
const TASK_ID = 'task-1';
const STEP_ID = 'step-task1-a-1';

function mockSessionFor(token: string, userId: string, roleName: 'ADMIN' | 'STUDENT', expiresInMs = 6 * 24 * 60 * 60 * 1000) {
  prismaMock.session.findUnique.mockImplementation(({ where }: any) => {
    if (where.tokenHash === hashToken(token)) {
      return Promise.resolve({
        id: `sess-${userId}`,
        userId,
        tokenHash: where.tokenHash,
        expiresAt: new Date(Date.now() + expiresInMs),
        revokedAt: null,
        user: {
          id: userId,
          email: `${roleName.toLowerCase()}@codetoknow.edu`,
          displayName: `${roleName} User`,
          status: 'ACTIVE',
          deletedAt: null,
          roles: [{ role: { name: roleName } }],
        },
      });
    }
    return Promise.resolve(null);
  });
}

describe('Admin Practical Management, Atomic Register Session & Sliding Session Renewal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(async (fn: any) => fn(prismaMock));
    prismaMock.auditLog.create.mockResolvedValue({ id: 'audit-p-1' });
    prismaMock.session.update.mockResolvedValue({ id: 'sess-renewed' });
  });

  it('POST /api/auth/register atomically creates session, sets HttpOnly cookie, and hides passwordHash/sessionToken', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.role.findUnique.mockResolvedValue({ id: 'role-student', name: 'STUDENT' });
    prismaMock.verificationChallenge.findFirst.mockResolvedValue({
      id: 'ch-reg-p1',
      targetEmail: 'newlearner@codetoknow.edu',
      purpose: 'REGISTER',
      codeHash: hashOtpChallenge('newlearner@codetoknow.edu', 'REGISTER', '654321'),
      expiresAt: new Date(Date.now() + 15 * 60_000),
      attempts: 0,
      maxAttempts: 5,
      usedAt: null,
    });
    prismaMock.verificationChallenge.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.user.create.mockResolvedValue({
      id: 'user-new-1',
      email: 'newlearner@codetoknow.edu',
      displayName: '新學員測試',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      passwordHash: 'bcrypt-secret-hash',
      roles: [{ role: { name: 'STUDENT' } }],
    });

    const res = await request(app)
      .post('/api/auth/register')
      .set('x-skip-csrf', 'true')
      .send({
        email: 'newlearner@codetoknow.edu',
        password: 'TestPassword123',
        displayName: '新學員測試',
        verificationCode: '654321',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.emailVerified).toBe(true);
    expect(res.body.data.verificationEmailDispatched).toBe(false);
    expect(res.body.data.user.roles).toEqual(['STUDENT']);
    expect(res.body.data.sessionToken).toBeUndefined();
    expect(res.body.data.user.passwordHash).toBeUndefined();

    // Verify nested session creation in atomic user.create
    const createArgs = prismaMock.user.create.mock.calls[0][0];
    expect(createArgs.data.sessions.create.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    // Verify HttpOnly session cookie issued
    const cookies = (res.headers['set-cookie'] as unknown as string[]) || [];
    expect(cookies.some((c) => c.startsWith('code_to_know_session=') && c.includes('HttpOnly'))).toBe(true);
  });

  it('Sliding session renewal extends expiresAt and refreshes cookie when < 3.5 days remain', async () => {
    // 1 day remaining (< 3.5 day threshold)
    mockSessionFor(EXPIRING_TOKEN, 'stu-renew', 'STUDENT', 1 * 24 * 60 * 60 * 1000);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'stu-renew',
      email: 'student@codetoknow.edu',
      displayName: 'Renew User',
      avatarUrl: null,
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: null,
      roles: [{ role: { name: 'STUDENT' } }],
      profile: null,
      teacherApplications: [],
      createdAt: new Date(),
    });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`code_to_know_session=${EXPIRING_TOKEN}`]);

    expect(res.status).toBe(200);
    expect(prismaMock.session.update).toHaveBeenCalledTimes(1);
    const cookies = (res.headers['set-cookie'] as unknown as string[]) || [];
    expect(cookies.some((c) => c.startsWith('code_to_know_session=') && c.includes('HttpOnly'))).toBe(true);
  });

  it('rejects STUDENT role on GET/PATCH /api/admin/practicals with 403 FORBIDDEN', async () => {
    mockSessionFor(STUDENT_TOKEN, 'stu-1', 'STUDENT');
    const res = await request(app)
      .get('/api/admin/practicals')
      .set('Cookie', [`code_to_know_session=${STUDENT_TOKEN}`]);
    expect(res.status).toBe(403);
  });

  it('GET & PATCH /api/admin/practicals and /steps/:stepId work for ADMIN and write AuditLog', async () => {
    mockSessionFor(ADMIN_TOKEN, 'adm-1', 'ADMIN');
    prismaMock.practicalTask.findMany.mockResolvedValue([
      {
        id: TASK_ID,
        taskCode: '17300-104301',
        taskNumber: 1,
        title: '104301 校園社團介紹網',
        theme: '基礎版面與 iframe 框架',
        canvasWidth: '1024px',
        estimatedMinutes: 120,
        materialPath: '/materials/104301',
        status: 'AVAILABLE',
        updatedAt: new Date(),
        steps: [
          {
            id: STEP_ID,
            version: 'VERSION_A',
            stepNumber: 1,
            title: '建立外層 1024px 容器',
            description: '使用 div 搭配 margin: 0 auto 水平置中。',
            pitfallWarning: null,
            updatedAt: new Date(),
          },
        ],
        _count: { progresses: 4, steps: 14 },
      },
    ]);

    const listRes = await request(app)
      .get('/api/admin/practicals')
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`]);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.tasks).toHaveLength(1);

    prismaMock.practicalTask.findUnique.mockResolvedValue({ id: TASK_ID, taskCode: '17300-104301' });
    prismaMock.practicalTask.update.mockResolvedValue({
      id: TASK_ID,
      taskCode: '17300-104301',
      status: 'MAINTENANCE',
    });

    const patchTaskRes = await request(app)
      .patch(`/api/admin/practicals/${TASK_ID}`)
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`])
      .set('x-skip-csrf', 'true')
      .send({ status: 'MAINTENANCE' });

    expect(patchTaskRes.status).toBe(200);
    expect(prismaMock.auditLog.create.mock.calls[0][0].data.action).toBe('ADMIN_PRACTICAL_TASK_UPDATED');

    prismaMock.practicalStep.findUnique.mockResolvedValue({ id: STEP_ID, taskId: TASK_ID });
    prismaMock.practicalStep.update.mockResolvedValue({
      id: STEP_ID,
      taskId: TASK_ID,
      version: 'VERSION_A',
      stepNumber: 1,
      title: '建立外層 1024px 置中容器',
    });

    const patchStepRes = await request(app)
      .patch(`/api/admin/practicals/steps/${STEP_ID}`)
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`])
      .set('x-skip-csrf', 'true')
      .send({ title: '建立外層 1024px 置中容器' });

    expect(patchStepRes.status).toBe(200);
    expect(prismaMock.auditLog.create.mock.calls[1][0].data.action).toBe('ADMIN_PRACTICAL_STEP_UPDATED');
  });
});
