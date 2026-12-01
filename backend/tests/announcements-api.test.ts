import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    session: { findUnique: vi.fn() },
    announcement: {
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    auditLog: { create: vi.fn() },
    $queryRaw: vi.fn(),
  },
}));

vi.mock('../src/config/database.js', () => ({
  prisma: prismaMock,
  resolveProductionSslConfig: vi.fn(),
}));

import { app } from '../src/app.js';
import { hashToken } from '../src/utils/tokens.js';
import { resolveExamActor } from '../src/modules/exams/exam.controller.js';
import { env } from '../src/config/env.js';

const ADMIN_TOKEN = 'admin-announcement-session-token';
const STUDENT_TOKEN = 'student-announcement-session-token';
const VALID_ANNOUNCEMENT_ID = '550e8400-e29b-41d4-a716-446655440010';

function mockSessionFor(token: string, userId: string, roleName: 'ADMIN' | 'STUDENT') {
  prismaMock.session.findUnique.mockImplementation(({ where }: any) => {
    if (where.tokenHash === hashToken(token)) {
      return Promise.resolve({
        id: `sess-${userId}`,
        userId,
        tokenHash: where.tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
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

describe('Platform Announcements CRUD & RBAC + P0 resolveExamActor Security Guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.auditLog.create.mockResolvedValue({ id: 'audit-1' });
  });

  afterEach(() => {
    (env as any).NODE_ENV = 'test';
  });

  it('GET /api/announcements returns ONLY PUBLISHED announcements for anonymous / non-admin users even if includeAll=true is forged', async () => {
    prismaMock.announcement.findMany.mockResolvedValue([
      {
        id: VALID_ANNOUNCEMENT_ID,
        title: '115年網頁設計丙級檢定公告',
        content: '最新學科題庫 605 題已完成更新。',
        category: 'EXAM_NEWS',
        targetRole: 'ALL',
        status: 'PUBLISHED',
        isPinned: true,
        publishedAt: new Date().toISOString(),
        author: { id: 'admin-1', displayName: '系統管理員' },
      },
    ]);
    prismaMock.announcement.count.mockResolvedValue(1);

    const res = await request(app).get('/api/announcements?includeAll=true');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.announcements).toHaveLength(1);

    const findManyArg = prismaMock.announcement.findMany.mock.calls[0][0];
    expect(findManyArg.where.status).toBe('PUBLISHED');
  });

  it('POST /api/announcements rejects STUDENT role with 403 FORBIDDEN', async () => {
    mockSessionFor(STUDENT_TOKEN, 'student-1', 'STUDENT');

    const res = await request(app)
      .post('/api/announcements')
      .set('Cookie', [`code_to_know_session=${STUDENT_TOKEN}`])
      .set('x-skip-csrf', 'true')
      .send({
        title: '非法發布測試',
        content: '一般學生不應具備發布平台公告之權限。',
      });

    expect(res.status).toBe(403);
    expect(prismaMock.announcement.create).not.toHaveBeenCalled();
  });

  it('POST /api/announcements rejects forged authorId field from ADMIN payload', async () => {
    mockSessionFor(ADMIN_TOKEN, 'admin-1', 'ADMIN');

    const res = await request(app)
      .post('/api/announcements')
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`])
      .set('x-skip-csrf', 'true')
      .send({
        authorId: 'forged-user-id',
        title: '系統維護公告',
        content: '本週六進行安全備份演練。',
      });

    expect(res.status).toBe(403);
    expect(prismaMock.announcement.create).not.toHaveBeenCalled();
  });

  it('POST / PATCH / DELETE /api/announcements allow ADMIN full lifecycle and write AuditLog', async () => {
    mockSessionFor(ADMIN_TOKEN, 'admin-1', 'ADMIN');

    const createdRecord = {
      id: VALID_ANNOUNCEMENT_ID,
      title: 'Staging 測試上線公告',
      content: '獨立 Staging 環境已完成安全驗證。',
      category: 'GENERAL',
      targetRole: 'ALL',
      status: 'PUBLISHED',
      isPinned: true,
      publishedAt: new Date(),
      authorId: 'admin-1',
      author: { id: 'admin-1', displayName: 'ADMIN User' },
    };
    prismaMock.announcement.create.mockResolvedValue(createdRecord);
    prismaMock.announcement.findUnique.mockResolvedValue(createdRecord);
    prismaMock.announcement.update.mockResolvedValue({ ...createdRecord, status: 'ARCHIVED' });
    prismaMock.announcement.delete.mockResolvedValue(createdRecord);

    const createRes = await request(app)
      .post('/api/announcements')
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`])
      .set('x-skip-csrf', 'true')
      .send({
        title: 'Staging 測試上線公告',
        content: '獨立 Staging 環境已完成安全驗證。',
        category: 'GENERAL',
        targetRole: 'ALL',
        status: 'PUBLISHED',
        isPinned: true,
      });
    expect(createRes.status).toBe(201);
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(1);

    const patchRes = await request(app)
      .patch(`/api/announcements/${VALID_ANNOUNCEMENT_ID}`)
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`])
      .set('x-skip-csrf', 'true')
      .send({ status: 'ARCHIVED' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.announcement.status).toBe('ARCHIVED');

    const delRes = await request(app)
      .delete(`/api/announcements/${VALID_ANNOUNCEMENT_ID}`)
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`])
      .set('x-skip-csrf', 'true');
    expect(delRes.status).toBe(200);
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(3);
  });

  it('P0 IDOR Guard: resolveExamActor strictly rejects spoofed x-user-id header in production/development mode', () => {
    (env as any).NODE_ENV = 'production';

    const forgedReq = {
      user: undefined,
      headers: { 'x-user-id': 'victim-user-uuid-1234' },
    } as any;

    expect(() => resolveExamActor(forgedReq)).toThrowError(/請先登入/);

    const catalogActor = resolveExamActor(forgedReq, { allowAnonymousCatalog: true });
    expect(catalogActor.id).toBe('__anonymous_guest__');
    expect(catalogActor.id).not.toBe('victim-user-uuid-1234');
  });
});
