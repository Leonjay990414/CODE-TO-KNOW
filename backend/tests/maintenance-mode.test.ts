import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { hashToken } from '../src/utils/tokens.js';

const TOKENS = {
  STUDENT: 'maint-student-token',
  TEACHER: 'maint-teacher-token',
  ADMIN: 'maint-admin-token',
  PLATFORM_ADMIN: 'maint-platform-admin-token',
  OPS: 'maint-ops-token',
};

const mockMaintenanceState = {
  enabled: false,
  message: '系統維護測試中，預計 30 分鐘後恢復。',
};

function makeSession(tokenHash: string) {
  const users: Record<string, { id: string; email: string; displayName: string; roles: string[] }> = {
    [hashToken(TOKENS.STUDENT)]: {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'student@codetoknow.edu',
      displayName: 'Student',
      roles: ['STUDENT'],
    },
    [hashToken(TOKENS.TEACHER)]: {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'teacher@codetoknow.edu',
      displayName: 'Teacher',
      roles: ['TEACHER', 'STUDENT'],
    },
    [hashToken(TOKENS.ADMIN)]: {
      id: '33333333-3333-4333-8333-333333333333',
      email: 'admin@codetoknow.edu',
      displayName: 'Admin',
      roles: ['ADMIN'],
    },
    [hashToken(TOKENS.PLATFORM_ADMIN)]: {
      id: '44444444-4444-4444-8444-444444444444',
      email: 'padmin@codetoknow.edu',
      displayName: 'Platform Admin',
      roles: ['PLATFORM_ADMIN'],
    },
    [hashToken(TOKENS.OPS)]: {
      id: '55555555-5555-4555-8555-555555555555',
      email: 'ops@codetoknow.edu',
      displayName: 'System Operator',
      roles: ['SYSTEM_OPERATOR'],
    },
  };

  const user = users[tokenHash];
  if (!user) return null;

  return {
    id: `sess-${user.id}`,
    userId: user.id,
    tokenHash,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    revokedAt: null,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      status: 'ACTIVE',
      deletedAt: null,
      roles: user.roles.map((name) => ({ role: { name } })),
    },
  };
}

vi.mock('../src/config/database.js', () => {
  const prismaMock = {
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    session: {
      findUnique: vi.fn(async ({ where }: any) => makeSession(where.tokenHash)),
    },
    systemSetting: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where?.key !== 'maintenance_notice') return null;
        return {
          key: 'maintenance_notice',
          valueJson: {
            enabled: mockMaintenanceState.enabled,
            message: mockMaintenanceState.message,
          },
          isPublic: true,
        };
      }),
    },
    question: {
      findMany: vi.fn(async () => []),
      count: vi.fn(async () => 0),
    },
  };

  return {
    prisma: prismaMock,
    createDatabasePool: vi.fn(),
    resolveProductionSslConfig: vi.fn(),
  };
});

import { createApp } from '../src/app.js';
import { invalidateMaintenanceCache } from '../src/middleware/maintenance.js';

describe('Platform maintenanceModeGuard & /api/system/status', () => {
  const app = createApp();

  beforeEach(() => {
    mockMaintenanceState.enabled = false;
    mockMaintenanceState.message = '系統維護測試中，預計 30 分鐘後恢復。';
    invalidateMaintenanceCache();
  });

  it('allows public and learning routes when maintenance mode is disabled', async () => {
    const statusRes = await request(app).get('/api/system/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.maintenanceMode).toBe(false);

    const qRes = await request(app).get('/api/questions?limit=1');
    expect(qRes.status).toBe(200);
  });

  it('blocks anonymous, STUDENT, and TEACHER routes with 503 PLATFORM_MAINTENANCE when enabled', async () => {
    mockMaintenanceState.enabled = true;
    invalidateMaintenanceCache();

    const statusRes = await request(app).get('/api/system/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.maintenanceMode).toBe(true);
    expect(statusRes.body.data.message).toContain('系統維護測試中');

    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);

    const csrfRes = await request(app).get('/api/auth/csrf-token');
    expect(csrfRes.status).toBe(200);

    const anonRes = await request(app).get('/api/questions?limit=1');
    expect(anonRes.status).toBe(503);
    expect(anonRes.body.error.code).toBe('PLATFORM_MAINTENANCE');
    expect(anonRes.body.error.message).toContain('系統維護測試中');

    const studentRes = await request(app)
      .get('/api/questions?limit=1')
      .set('Cookie', [`code_to_know_session=${TOKENS.STUDENT}`]);
    expect(studentRes.status).toBe(503);
    expect(studentRes.body.error.code).toBe('PLATFORM_MAINTENANCE');

    const teacherRes = await request(app)
      .get('/api/questions?limit=1')
      .set('Cookie', [`code_to_know_session=${TOKENS.TEACHER}`]);
    expect(teacherRes.status).toBe(503);
    expect(teacherRes.body.error.code).toBe('PLATFORM_MAINTENANCE');
  });

  it('allows PLATFORM_ADMIN, ADMIN, and SYSTEM_OPERATOR through while maintenance is enabled', async () => {
    mockMaintenanceState.enabled = true;
    invalidateMaintenanceCache();

    for (const token of [TOKENS.PLATFORM_ADMIN, TOKENS.ADMIN, TOKENS.OPS]) {
      const res = await request(app)
        .get('/api/questions?limit=1')
        .set('Cookie', [`code_to_know_session=${token}`]);
      expect(res.status).toBe(200);
    }
  });
});
