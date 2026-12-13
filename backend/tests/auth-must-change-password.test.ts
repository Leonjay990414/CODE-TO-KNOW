import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { hashPassword } from '../src/utils/password.js';
import { authService } from '../src/modules/auth/auth.service.js';

const app = createApp();

describe('Auth Security Hardening: mustChangePassword Enforcement & Reset Token Rotation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks protected admin/teacher routes with 403 PASSWORD_CHANGE_REQUIRED while allowing /auth/me and /auth/change-password', async () => {
    let mustChange = true;
    const currentHash = await hashPassword('TempAdminPass123!');

    vi.spyOn(prisma.session, 'findUnique').mockImplementation((async () => ({
      id: 'sess-temp-admin',
      userId: 'admin-temp-1',
      tokenHash: 'hash-temp-admin',
      expiresAt: new Date(Date.now() + 7 * 24 * 3600_000),
      revokedAt: null,
      user: {
        id: 'admin-temp-1',
        email: 'tempadmin@codetoknow.edu',
        displayName: 'Temp Admin',
        status: 'ACTIVE',
        deletedAt: null,
        emailVerifiedAt: null,
        mustChangePassword: mustChange,
        roles: [{ role: { name: 'PLATFORM_ADMIN' } }],
      },
    })) as any);

    vi.spyOn(prisma.user, 'findUnique').mockImplementation((async () => ({
      id: 'admin-temp-1',
      email: 'tempadmin@codetoknow.edu',
      displayName: 'Temp Admin',
      avatarUrl: null,
      status: 'ACTIVE',
      emailVerifiedAt: null,
      mustChangePassword: mustChange,
      passwordHash: currentHash,
      deletedAt: null,
      roles: [{ role: { name: 'PLATFORM_ADMIN' } }],
      profile: null,
      teacherApplications: [],
      createdAt: new Date(),
    })) as any);

    // 1. Admin overview & teacher routes MUST be blocked server-side when mustChangePassword=true
    const blockedOverview = await request(app)
      .get('/api/admin/overview')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=temp-tok`]);
    expect(blockedOverview.status).toBe(403);
    expect(blockedOverview.body.error?.code).toBe('PASSWORD_CHANGE_REQUIRED');

    const blockedRoles = await request(app)
      .get('/api/admin/roles')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=temp-tok`]);
    expect(blockedRoles.status).toBe(403);
    expect(blockedRoles.body.error?.code).toBe('PASSWORD_CHANGE_REQUIRED');

    // 2. /api/auth/me remains accessible so the UI can inspect mustChangePassword=true and render prompt
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=temp-tok`]);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.mustChangePassword).toBe(true);
    expect(meRes.body.data.user.emailVerifiedAt).toBeNull();

    // 3. Changing password clears mustChangePassword=false and revokes other sessions
    vi.spyOn(prisma, '$transaction').mockImplementation((async (fn: any) =>
      fn({
        user: {
          update: vi.fn().mockImplementation(async ({ data }: any) => {
            if (typeof data.mustChangePassword === 'boolean') {
              mustChange = data.mustChangePassword;
            }
            return { id: 'admin-temp-1', mustChangePassword: mustChange };
          }),
        },
        session: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
        auditLog: { create: vi.fn().mockResolvedValue({ id: 'aud-1' }) },
      })) as any);
    vi.spyOn(prisma.emailNotification, 'findFirst').mockResolvedValue(null as any);

    const changeRes = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=temp-tok`, `${CSRF_COOKIE_NAME}=csrf-1`])
      .set(CSRF_HEADER_NAME, 'csrf-1')
      .send({ currentPassword: 'TempAdminPass123!', newPassword: 'NewStrongPassword456!' });
    expect(changeRes.status).toBe(200);
    expect(mustChange).toBe(false);

    // 4. After password change, /api/admin/roles succeeds (200)
    vi.spyOn(prisma.role, 'findMany').mockResolvedValue([] as any);
    vi.spyOn(prisma.user, 'findMany').mockResolvedValue([] as any);
    vi.spyOn(prisma.userRole, 'groupBy').mockResolvedValue([] as any);
    const rolesRes = await request(app)
      .get('/api/admin/roles')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=temp-tok`]);
    expect(rolesRes.status).toBe(200);
  });

  it('invalidates prior unused password reset tokens when issuing a newer reset request', async () => {
    const updateManySpy = vi.fn().mockResolvedValue({ count: 1 });
    const createSpy = vi.fn().mockResolvedValue({ id: 'prt-new' });

    vi.spyOn(prisma.user, 'findUnique').mockResolvedValue({
      id: 'user-reset-1',
      email: 'reset@codetoknow.edu',
      displayName: 'Reset User',
      status: 'ACTIVE',
      deletedAt: null,
    } as any);
    vi.spyOn(prisma.passwordResetToken, 'updateMany').mockImplementation(updateManySpy);
    vi.spyOn(prisma.passwordResetToken, 'create').mockImplementation(createSpy);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'aud-r1' } as any);

    const res = await authService.requestPasswordReset('reset@codetoknow.edu');
    expect(res.success).toBe(true);
    expect(updateManySpy).toHaveBeenCalledWith({
      where: { userId: 'user-reset-1', usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(createSpy).toHaveBeenCalledTimes(1);
  });
});
