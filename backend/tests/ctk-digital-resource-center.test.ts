import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { PRISMA_MODEL_OWNERSHIP_INVENTORY } from '../src/utils/ownership.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const app = createApp();

function mockSession(roleName: 'STUDENT' | 'TEACHER' | 'ADMIN', userId = `user-${roleName.toLowerCase()}-1`) {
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
      emailVerifiedAt: new Date(),
      roles: [{ role: { name: roleName } }],
    },
  } as any);
  return userId;
}

describe('CTK Digital Resource Center: Sync, Guest Merge, IDOR, CSRF, Admin Governance & Naming Integrity', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('registers all 3 digital resource models in PRISMA_MODEL_OWNERSHIP_INVENTORY', () => {
    const models = new Set(PRISMA_MODEL_OWNERSHIP_INVENTORY.map((m) => m.model));
    expect(models.has('UserResourceAnnotation')).toBe(true);
    expect(models.has('UserPracticalChecklist')).toBe(true);
    expect(models.has('AdminManagedResource')).toBe(true);
  });

  it('rejects unauthenticated requests to personal sync and admin resource endpoints with 401', async () => {
    const stateRes = await request(app).get('/api/resources/state');
    expect(stateRes.status).toBe(401);

    const annRes = await request(app)
      .put('/api/resources/annotations')
      .set('Cookie', `${CSRF_COOKIE_NAME}=csrf-tok-1`)
      .set(CSRF_HEADER_NAME, 'csrf-tok-1')
      .send({ assetKey: 'pdf-1', pageNumber: 1 });
    expect(annRes.status).toBe(401);

    const chkRes = await request(app)
      .put('/api/resources/checklists')
      .set('Cookie', `${CSRF_COOKIE_NAME}=csrf-tok-1`)
      .set(CSRF_HEADER_NAME, 'csrf-tok-1')
      .send({ taskNumber: 1, itemKey: 'self-1-1', isChecked: true });
    expect(chkRes.status).toBe(401);

    const adminListRes = await request(app).get('/api/resources/admin-items');
    expect(adminListRes.status).toBe(401);
  });

  it('enforces CSRF protection and blocks forged userId IDOR attempts on sync endpoints', async () => {
    const studentId = mockSession('STUDENT', 'student-owner-1');

    // Missing CSRF header -> 403
    const noCsrfRes = await request(app)
      .put('/api/resources/annotations')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-tok-2`])
      .send({
        assetKey: 'pdf-173003A17',
        pageNumber: 2,
        annotationsJson: [],
        readingPage: 2,
        bookmarked: true,
      });
    expect(noCsrfRes.status).toBe(403);

    // Forged owner userId -> 403 OWNERSHIP_FORBIDDEN
    const forgedRes = await request(app)
      .put('/api/resources/annotations')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-tok-2`])
      .set(CSRF_HEADER_NAME, 'csrf-tok-2')
      .send({
        userId: 'other-student-999',
        assetKey: 'pdf-173003A17',
        pageNumber: 2,
        annotationsJson: [],
        readingPage: 2,
        bookmarked: true,
      });
    expect(forgedRes.status).toBe(403);
    expect(forgedRes.body?.error?.code).toBe('OWNERSHIP_FORBIDDEN');

    const forgedChkRes = await request(app)
      .put('/api/resources/checklists')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-tok-2`])
      .set(CSRF_HEADER_NAME, 'csrf-tok-2')
      .send({
        userId: 'other-student-999',
        taskNumber: 1,
        itemKey: 'self-1-1',
        isChecked: true,
      });
    expect(forgedChkRes.status).toBe(403);

    // Legitimate GET /state filters strictly by req.user.id
    const findAnnSpy = vi
      .spyOn(prisma.userResourceAnnotation, 'findMany')
      .mockResolvedValue([] as any);
    const findChkSpy = vi
      .spyOn(prisma.userPracticalChecklist, 'findMany')
      .mockResolvedValue([] as any);

    const stateRes = await request(app)
      .get('/api/resources/state')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`]);
    expect(stateRes.status).toBe(200);
    expect(findAnnSpy).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: studentId } }));
    expect(findChkSpy).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: studentId } }));
  });

  it('merges guest IndexedDB records non-destructively without overwriting existing cloud data', async () => {
    const studentId = mockSession('STUDENT', 'student-merge-1');

    const createdAnnotations: any[] = [];
    const createdChecklists: any[] = [];

    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        userResourceAnnotation: {
          findMany: vi.fn().mockResolvedValue([
            { userId: studentId, assetKey: 'pdf-173003A17', pageNumber: 1 },
          ]),
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            createdAnnotations.push(data);
            return data;
          }),
        },
        userPracticalChecklist: {
          findMany: vi.fn().mockResolvedValue([
            { userId: studentId, taskNumber: 1, itemKey: 'self-1-1' },
          ]),
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            createdChecklists.push(data);
            return data;
          }),
        },
      };
      return cb(tx);
    });

    const mergeRes = await request(app)
      .post('/api/resources/merge-guest')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-merge`])
      .set(CSRF_HEADER_NAME, 'csrf-merge')
      .send({
        annotations: [
          {
            assetKey: 'pdf-173003A17',
            pageNumber: 1, // already exists in cloud -> must skip!
            annotationsJson: [],
            personalNote: 'guest copy should not overwrite cloud',
            readingPage: 1,
            bookmarked: true,
          },
          {
            assetKey: 'pdf-900110A11',
            pageNumber: 3, // new -> must merge!
            annotationsJson: [{ id: 's1', tool: 'pen', color: '#B91C1C', size: 2, points: [{ x: 0.1, y: 0.2 }] }],
            personalNote: 'guest note for 90011 page 3',
            readingPage: 3,
            bookmarked: true,
          },
        ],
        checklists: [
          { taskNumber: 1, itemKey: 'self-1-1', isChecked: false, note: 'should skip' },
          { taskNumber: 2, itemKey: 'self-2-1', isChecked: true, note: 'completed offline' },
        ],
      });

    expect(mergeRes.status).toBe(200);
    expect(mergeRes.body.data).toEqual({
      mergedAnnotations: 1,
      skippedExistingAnnotations: 1,
      mergedChecklists: 1,
      skippedExistingChecklists: 1,
    });
    expect(createdAnnotations).toHaveLength(1);
    expect(createdAnnotations[0].assetKey).toBe('pdf-900110A11');
    expect(createdChecklists).toHaveLength(1);
    expect(createdChecklists[0].itemKey).toBe('self-2-1');
  });

  it('enforces ADMIN-only RBAC and AuditLog recording on /api/resources/admin-items', async () => {
    mockSession('TEACHER', 'teacher-not-admin');
    const teacherGet = await request(app)
      .get('/api/resources/admin-items')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`]);
    expect(teacherGet.status).toBe(403);

    const teacherPost = await request(app)
      .post('/api/resources/admin-items')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-adm`])
      .set(CSRF_HEADER_NAME, 'csrf-adm')
      .send({
        resourceKey: 'test-res-1',
        domain: 'THEORY',
        title: 'Test PDF',
        category: 'OFFICIAL_PDF',
        fileName: 'test.pdf',
      });
    expect(teacherPost.status).toBe(403);

    const adminId = mockSession('ADMIN', 'admin-owner-1');
    const createdRow = {
      id: '11111111-1111-4111-8111-111111111111',
      resourceKey: 'handout-task1-supplement',
      domain: 'PRACTICAL',
      subjectCode: '17300-104301',
      taskNumber: 1,
      title: '題組一補充說明講義',
      category: 'HANDOUT_PDF',
      fileName: 'task-1-extra.pdf',
      mimeType: 'application/pdf',
      fileSizeBytes: 204800,
      versionTag: 'V1',
      isActive: true,
      storageKey: null,
      notes: '測試納管',
      updatedById: adminId,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.spyOn(prisma.adminManagedResource, 'findUnique').mockResolvedValue(null);
    const auditLogs: any[] = [];
    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        adminManagedResource: {
          create: vi.fn().mockResolvedValue(createdRow),
        },
        auditLog: {
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            auditLogs.push(data);
            return data;
          }),
        },
      };
      return cb(tx);
    });

    const adminPost = await request(app)
      .post('/api/resources/admin-items')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-adm`])
      .set(CSRF_HEADER_NAME, 'csrf-adm')
      .send({
        resourceKey: 'handout-task1-supplement',
        domain: 'PRACTICAL',
        subjectCode: '17300-104301',
        taskNumber: 1,
        title: '題組一補充說明講義',
        category: 'HANDOUT_PDF',
        fileName: 'task-1-extra.pdf',
        fileSizeBytes: 204800,
        versionTag: 'V1',
        isActive: true,
      });

    expect(adminPost.status).toBe(201);
    expect(adminPost.body.data.resourceKey).toBe('handout-task1-supplement');
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].action).toBe('ADMIN_RESOURCE_CREATED');
  });

  it('uses canonical 題組一～題組五 naming with zero T 組 labels in all Digital Resource Center pages', () => {
    const pages = [
      'ResourceCenterHubPage.tsx',
      'TheoryResourcesCenterPage.tsx',
      'PracticalResourcesCenterPage.tsx',
      'PracticalChecklistPage.tsx',
    ];
    for (const file of pages) {
      const content = fs.readFileSync(path.join(ROOT, 'frontend', 'src', 'pages', 'public', file), 'utf8');
      expect(content).not.toMatch(/T\s*組|T[1-5]\s*題組/);
    }
  });

  it('supports scoped per-page deletion on DELETE /api/resources/annotations/:assetKey?pageNumber=N without cross-user access', async () => {
    const studentId = mockSession('STUDENT', 'student-del-1');
    const delSpy = vi
      .spyOn(prisma.userResourceAnnotation, 'deleteMany')
      .mockResolvedValue({ count: 1 } as any);

    const res = await request(app)
      .delete('/api/resources/annotations/theory-q%3A%3A17300%3A01%3A%3A1?pageNumber=2')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-del-1`])
      .set(CSRF_HEADER_NAME, 'csrf-del-1');

    expect(res.status).toBe(200);
    expect(res.body.data.deletedCount).toBe(1);
    expect(res.body.data.pageNumber).toBe(2);
    expect(delSpy).toHaveBeenCalledWith({
      where: {
        userId: studentId,
        assetKey: 'theory-q::17300:01::1',
        pageNumber: 2,
      },
    });
  });
});
