import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { persistentEmailService } from '../src/services/persistent-email.service.js';

const app = createApp();

describe('CTK-PRODUCTION-REPAIR-03: Teacher Approval Role, Session Sync & Email Unification', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('atomically grants TEACHER role + verified TeacherProfile on approval and immediately exposes fresh role on existing Session via GET /api/auth/me and teacher APIs', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const adminId = '22222222-2222-4222-8222-222222222222';
    const applicationId = '33333333-3333-4333-8333-333333333333';
    let dbRoles = ['STUDENT'];
    let dbAppStatus = 'PENDING';
    let teacherProfileUpserted: any = null;

    vi.spyOn(persistentEmailService, 'notifySafely').mockResolvedValue(null as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({ id: 'audit-1' } as any);
    vi.spyOn(prisma.securityEvent, 'create').mockResolvedValue({ id: 'sec-1' } as any);
    vi.spyOn(prisma.session, 'update').mockResolvedValue({ id: 'sess-1' } as any);

    // Mock session lookup that reads live user.roles on every request (matching authenticate.ts)
    vi.spyOn(prisma.session, 'findUnique').mockImplementation((async (args: any) => {
      const hash = args?.where?.tokenHash;
      if (!hash) return null;
      const isAdminSession = hash.includes('admin') || currentCaller === 'ADMIN';
      if (isAdminSession) {
        return {
          id: 'sess-admin',
          userId: adminId,
          tokenHash: 'hash-admin',
          expiresAt: new Date(Date.now() + 7 * 24 * 3600_000),
          revokedAt: null,
          user: {
            id: adminId,
            email: 'admin@example.com',
            displayName: 'Platform Admin',
            status: 'ACTIVE',
            deletedAt: null,
            emailVerifiedAt: new Date(),
            roles: [{ role: { name: 'PLATFORM_ADMIN' } }],
          },
        };
      }
      return {
        id: 'sess-student',
        userId,
        tokenHash: 'hash-student',
        expiresAt: new Date(Date.now() + 7 * 24 * 3600_000),
        revokedAt: null,
        user: {
          id: userId,
          email: 'applicant@example.com',
          displayName: 'Applicant User',
          status: 'ACTIVE',
          deletedAt: null,
          emailVerifiedAt: new Date(),
          roles: dbRoles.map((r) => ({ role: { name: r } })),
        },
      };
    }) as any);

    let currentCaller: 'STUDENT' | 'ADMIN' = 'STUDENT';

    vi.spyOn(prisma.user, 'findUnique').mockImplementation((async () => ({
      id: userId,
      email: 'applicant@example.com',
      displayName: 'Applicant User',
      avatarUrl: null,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      mustChangePassword: false,
      deletedAt: null,
      roles: dbRoles.map((r) => ({ role: { name: r } })),
      profile: null,
      teacherApplications: [
        {
          id: applicationId,
          status: dbAppStatus,
          schoolName: '台北科技高中',
          subject: '網頁設計',
        },
      ],
      createdAt: new Date(),
    })) as any);

    vi.spyOn(prisma.teacherApplication, 'findUnique').mockResolvedValue({
      id: applicationId,
      userId,
      schoolName: '台北科技高中',
      subject: '網頁設計',
      status: 'PENDING',
      user: {
        id: userId,
        email: 'applicant@example.com',
        displayName: 'Applicant User',
        status: 'ACTIVE',
        deletedAt: null,
      },
    } as any);

    vi.spyOn(prisma.role, 'findUnique').mockResolvedValue({
      id: 'role-teacher-id',
      name: 'TEACHER',
    } as any);

    vi.spyOn(prisma, '$transaction').mockImplementation((async (fn: any) => {
      const tx = {
        teacherApplication: {
          updateMany: vi.fn(async () => {
            dbAppStatus = 'APPROVED';
            return { count: 1 };
          }),
          findUnique: vi.fn(async () => ({
            id: applicationId,
            userId,
            status: 'APPROVED',
            reviewedBy: adminId,
          })),
        },
        userRole: {
          upsert: vi.fn(async () => {
            if (!dbRoles.includes('TEACHER')) {
              dbRoles.push('TEACHER');
            }
            return { id: 'ur-1', userId, roleId: 'role-teacher-id' };
          }),
        },
        teacherProfile: {
          upsert: vi.fn(async (args: any) => {
            teacherProfileUpserted = args.create;
            return { id: 'tp-1', ...args.create };
          }),
        },
        teacherVerificationDocument: {
          updateMany: vi.fn(async () => ({ count: 0 })),
        },
        teacherApplicationReviewLog: {
          create: vi.fn(async () => ({ id: 'log-1' })),
        },
      };
      return fn(tx);
    }) as any);

    vi.spyOn(prisma.teacherProfile, 'findUnique').mockImplementation((async () =>
      teacherProfileUpserted ? { id: 'tp-1', ...teacherProfileUpserted } : null
    ) as any);

    // 1. Before approval: student CANNOT access teacher profile (403 Forbidden)
    currentCaller = 'STUDENT';
    const beforeTeacherRes = await request(app)
      .get('/api/teachers/profile')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=student-session`]);
    expect(beforeTeacherRes.status).toBe(403);

    // 2. Admin approves teacher application
    currentCaller = 'ADMIN';
    const approveRes = await request(app)
      .post(`/api/admin/teacher-applications/${applicationId}/approve`)
      .set('Cookie', [
        `${SESSION_COOKIE_NAME}=admin-session`,
        `${CSRF_COOKIE_NAME}=csrf-tok`,
      ])
      .set(CSRF_HEADER_NAME, 'csrf-tok')
      .send({ reviewNote: '資格文件齊備，核准開通教師權限' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.application.status).toBe('APPROVED');
    expect(dbRoles).toContain('TEACHER');
    expect(teacherProfileUpserted).toMatchObject({
      userId,
      schoolName: '台北科技高中',
      department: '網頁設計',
      isVerified: true,
    });

    // 3. Returning to SAME student session: GET /api/auth/me MUST bypass cache & include TEACHER
    currentCaller = 'STUDENT';
    const meAfterRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=student-session`]);
    expect(meAfterRes.status).toBe(200);
    expect(String(meAfterRes.headers['cache-control'] || '')).toContain('no-store');
    expect(meAfterRes.body.data.user.roles).toContain('TEACHER');
    expect(meAfterRes.body.data.user.latestTeacherApplication.status).toBe('APPROVED');

    // 4. Student's EXISTING session immediately passes requireRoles(['TEACHER', 'ADMIN']) without 403
    const afterProfileRes = await request(app)
      .get('/api/teachers/profile')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=student-session`]);
    expect(afterProfileRes.status).toBe(200);
    expect(afterProfileRes.body.data.profile.schoolName).toBe('台北科技高中');
    expect(afterProfileRes.body.data.profile.isVerified).toBe(true);
  });
});
