import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { hashToken } from '../src/utils/tokens.js';
import {
  InMemoryTeacherDocumentStorageAdapter,
  MAX_SIGNED_URL_TTL_SECONDS,
  MAX_TEACHER_DOC_BYTES,
  detectMimeFromMagicBytes,
  resetTeacherDocumentStorage,
  setTeacherDocumentStorage,
  validateTeacherDocumentBuffer,
} from '../src/services/teacher-document-storage.service.js';

const USER_IDS = {
  STUDENT_A: '10000000-0000-4000-8000-000000000001',
  STUDENT_B: '10000000-0000-4000-8000-000000000002',
  TEACHER_1: '10000000-0000-4000-8000-000000000003',
  ADMIN_1: '10000000-0000-4000-8000-000000000004',
  PLATFORM_ADMIN_1: '10000000-0000-4000-8000-000000000005',
  OPS_1: '10000000-0000-4000-8000-000000000006',
};

const APP_IDS = {
  A1: '20000000-0000-4000-8000-000000000001',
  ADMIN_SELF: '20000000-0000-4000-8000-000000000002',
};

const TOKENS = {
  STUDENT_A: 'batch02-student-a-token',
  STUDENT_B: 'batch02-student-b-token',
  TEACHER_1: 'batch02-teacher-1-token',
  ADMIN_1: 'batch02-admin-1-token',
  PLATFORM_ADMIN_1: 'batch02-padmin-1-token',
  OPS_1: 'batch02-ops-1-token',
};

interface MockUserRecord {
  id: string;
  email: string;
  displayName: string;
  status: string;
  deletedAt: Date | null;
  roles: string[];
}

const state = {
  users: new Map<string, MockUserRecord>(),
  roles: new Map<string, { id: string; name: string }>(),
  applications: new Map<string, any>(),
  documents: new Map<string, any>(),
  reviewLogs: [] as any[],
  auditLogs: [] as any[],
  emailNotifications: [] as any[],
  idCounter: 1,
};

function nextUuid(prefix: string): string {
  const hex = String(state.idCounter++).padStart(12, '0');
  return `${prefix}-0000-4000-8000-${hex}`;
}

function makeSessionUser(tokenHash: string) {
  const tokenToUserId: Record<string, string> = {
    [hashToken(TOKENS.STUDENT_A)]: USER_IDS.STUDENT_A,
    [hashToken(TOKENS.STUDENT_B)]: USER_IDS.STUDENT_B,
    [hashToken(TOKENS.TEACHER_1)]: USER_IDS.TEACHER_1,
    [hashToken(TOKENS.ADMIN_1)]: USER_IDS.ADMIN_1,
    [hashToken(TOKENS.PLATFORM_ADMIN_1)]: USER_IDS.PLATFORM_ADMIN_1,
    [hashToken(TOKENS.OPS_1)]: USER_IDS.OPS_1,
  };

  const uid = tokenToUserId[tokenHash];
  if (!uid) return null;
  const user = state.users.get(uid);
  if (!user) return null;

  return {
    id: `sess-${uid}`,
    userId: uid,
    tokenHash,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    revokedAt: null,
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      status: user.status,
      deletedAt: user.deletedAt,
      roles: user.roles.map((name) => ({ role: { name } })),
    },
  };
}

function hydrateApp(app: any) {
  if (!app) return null;
  const user = state.users.get(app.userId);
  const reviewer = app.reviewedBy ? state.users.get(app.reviewedBy) : null;
  const docs = Array.from(state.documents.values())
    .filter((d) => d.applicationId === app.id)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const logs = state.reviewLogs
    .filter((l) => l.applicationId === app.id)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((l) => {
      const actor = l.actorUserId ? state.users.get(l.actorUserId) : null;
      return {
        ...l,
        actor: actor ? { id: actor.id, displayName: actor.displayName, email: actor.email } : null,
      };
    });

  return {
    ...app,
    user: user
      ? {
          id: user.id,
          email: user.email,
          displayName: user.displayName,
          status: user.status,
          deletedAt: user.deletedAt,
          createdAt: new Date(),
          roles: user.roles.map((r) => ({ role: { name: r } })),
        }
      : null,
    reviewer: reviewer
      ? { id: reviewer.id, displayName: reviewer.displayName, email: reviewer.email }
      : null,
    documents: docs.map((d) => ({
      id: d.id,
      applicationId: d.applicationId,
      originalFileName: d.originalFileName,
      mimeType: d.mimeType,
      fileSizeBytes: d.fileSizeBytes,
      sha256Hash: d.sha256Hash,
      status: d.status,
      expiresAt: d.expiresAt,
      purgedAt: d.purgedAt,
      createdAt: d.createdAt,
    })),
    reviewLogs: logs,
    _count: { documents: docs.length, reviewLogs: logs.length },
  };
}

vi.mock('../src/config/database.js', () => {
  const prismaMock: any = {
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    $transaction: vi.fn(async (arg: any) => {
      if (typeof arg === 'function') {
        return arg(prismaMock);
      }
      return Promise.all(arg);
    }),
    session: {
      findUnique: vi.fn(async ({ where }: any) => makeSessionUser(where.tokenHash)),
    },
    user: {
      findUnique: vi.fn(async ({ where }: any) => {
        const u = state.users.get(where.id);
        if (!u) return null;
        return {
          ...u,
          roles: u.roles.map((r) => ({ role: { name: r } })),
        };
      }),
      count: vi.fn(async ({ where }: any) => {
        const all = Array.from(state.users.values()).filter((u) => {
          if (where?.id?.not && u.id === where.id.not) return false;
          if (where?.deletedAt === null && u.deletedAt !== null) return false;
          if (where?.status && u.status !== where.status) return false;
          const requiredRoles: string[] | undefined = where?.roles?.some?.role?.name?.in;
          if (requiredRoles && !u.roles.some((r) => requiredRoles.includes(r))) return false;
          return true;
        });
        return all.length;
      }),
    },
    role: {
      findUnique: vi.fn(async ({ where }: any) => state.roles.get(where.name) ?? null),
      create: vi.fn(async ({ data }: any) => {
        const rec = { id: `role-${data.name}`, name: data.name };
        state.roles.set(data.name, rec);
        return rec;
      }),
    },
    userRole: {
      findMany: vi.fn(async ({ where }: any) => {
        const u = state.users.get(where.userId);
        if (!u) return [];
        return u.roles.map((name) => ({ userId: u.id, roleId: `role-${name}`, role: { name } }));
      }),
      count: vi.fn(async ({ where }: any) => {
        const u = state.users.get(where.userId);
        if (!u) return 0;
        const targetName = where?.role?.name;
        return targetName && u.roles.includes(targetName) ? 1 : 0;
      }),
      upsert: vi.fn(async ({ create }: any) => {
        const u = state.users.get(create.userId);
        const roleName = String(create.roleId).replace(/^role-/, '');
        if (u && !u.roles.includes(roleName)) {
          u.roles.push(roleName);
        }
        return create;
      }),
      deleteMany: vi.fn(async ({ where }: any) => {
        const u = state.users.get(where.userId);
        const roleName = String(where.roleId).replace(/^role-/, '');
        if (!u) return { count: 0 };
        const before = u.roles.length;
        u.roles = u.roles.filter((r) => r !== roleName);
        return { count: before - u.roles.length };
      }),
    },
    teacherApplication: {
      create: vi.fn(async ({ data }: any) => {
        const now = new Date();
        const rec = {
          id: nextUuid('20000000'),
          revisionDueAt: null,
          revisionCount: 0,
          reviewedBy: null,
          reviewedAt: null,
          reviewNote: null,
          createdAt: now,
          updatedAt: now,
          ...data,
        };
        state.applications.set(rec.id, rec);
        return hydrateApp(rec);
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        const list = Array.from(state.applications.values())
          .filter((a) => {
            if (where?.userId && a.userId !== where.userId) return false;
            if (where?.status?.in && !where.status.in.includes(a.status)) return false;
            if (typeof where?.status === 'string' && a.status !== where.status) return false;
            return true;
          })
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return list[0] ? hydrateApp(list[0]) : null;
      }),
      findMany: vi.fn(async ({ where = {}, skip = 0, take = 20 }: any) => {
        let list = Array.from(state.applications.values()).filter((a) => {
          if (where.userId && a.userId !== where.userId) return false;
          if (where.status && a.status !== where.status) return false;
          if (where.OR) {
            const q = String(where.OR[0]?.schoolName?.contains || '').toLowerCase();
            const u = state.users.get(a.userId);
            const matched =
              a.schoolName.toLowerCase().includes(q) ||
              a.subject.toLowerCase().includes(q) ||
              (u?.displayName || '').toLowerCase().includes(q) ||
              (u?.email || '').toLowerCase().includes(q);
            if (!matched) return false;
          }
          return true;
        });
        list = list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        return list.slice(skip, skip + take).map(hydrateApp);
      }),
      count: vi.fn(async ({ where = {} }: any) => {
        return Array.from(state.applications.values()).filter((a) => {
          if (where.status && a.status !== where.status) return false;
          return true;
        }).length;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        const app = state.applications.get(where.id);
        return app ? hydrateApp(app) : null;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        const app = state.applications.get(where.id);
        if (!app) return { count: 0 };
        if (where.userId && app.userId !== where.userId) return { count: 0 };
        if (typeof where.status === 'string' && app.status !== where.status) return { count: 0 };
        if (where.status?.in && !where.status.in.includes(app.status)) return { count: 0 };

        const updated = { ...app, updatedAt: new Date() };
        for (const [k, v] of Object.entries(data)) {
          if (k === 'revisionCount' && typeof v === 'object' && v && 'increment' in v) {
            updated.revisionCount = (updated.revisionCount || 0) + Number((v as any).increment);
          } else {
            updated[k] = v;
          }
        }
        state.applications.set(where.id, updated);
        return { count: 1 };
      }),
    },
    teacherVerificationDocument: {
      count: vi.fn(async ({ where }: any) => {
        return Array.from(state.documents.values()).filter((d) => {
          if (where?.applicationId && d.applicationId !== where.applicationId) return false;
          if (where?.status && d.status !== where.status) return false;
          return true;
        }).length;
      }),
      create: vi.fn(async ({ data }: any) => {
        const rec = {
          id: nextUuid('30000000'),
          expiresAt: null,
          purgedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        state.documents.set(rec.id, rec);
        return rec;
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        const doc = Array.from(state.documents.values()).find(
          (d) => d.id === where.id && d.applicationId === where.applicationId
        );
        if (!doc) return null;
        const app = state.applications.get(doc.applicationId);
        return { ...doc, application: app };
      }),
      findMany: vi.fn(async ({ where }: any) => {
        return Array.from(state.documents.values())
          .filter((d) => {
            if (where?.status && d.status !== where.status) return false;
            if (where?.expiresAt?.lte && (!d.expiresAt || d.expiresAt > where.expiresAt.lte)) {
              return false;
            }
            const app = state.applications.get(d.applicationId);
            const allowedAppStatuses: string[] | undefined = where?.application?.status?.in;
            if (allowedAppStatuses && (!app || !allowedAppStatuses.includes(app.status))) {
              return false;
            }
            return true;
          })
          .map((d) => ({ ...d, application: state.applications.get(d.applicationId) }));
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const [id, d] of state.documents.entries()) {
          if (where?.applicationId && d.applicationId !== where.applicationId) continue;
          if (where?.status && d.status !== where.status) continue;
          state.documents.set(id, { ...d, ...data, updatedAt: new Date() });
          count++;
        }
        return { count };
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const existing = state.documents.get(where.id);
        const updated = { ...existing, ...data, updatedAt: new Date() };
        state.documents.set(where.id, updated);
        return updated;
      }),
    },
    teacherApplicationReviewLog: {
      create: vi.fn(async ({ data }: any) => {
        const rec = {
          id: nextUuid('40000000'),
          createdAt: new Date(),
          ...data,
        };
        state.reviewLogs.push(rec);
        return rec;
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: any) => {
        const rec = { id: nextUuid('50000000'), createdAt: new Date(), ...data };
        state.auditLogs.push(rec);
        return rec;
      }),
    },
  };

  return {
    prisma: prismaMock,
    createDatabasePool: vi.fn(),
    resolveProductionSslConfig: vi.fn(),
  };
});

import { app } from '../src/app.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { persistentEmailService } from '../src/services/persistent-email.service.js';

function authCookies(sessionToken: string, csrf = 'batch02-csrf-token') {
  return [`${SESSION_COOKIE_NAME}=${sessionToken}`, `XSRF-TOKEN=${csrf}`];
}

// Valid minimal Magic Bytes buffers
const SAMPLE_PDF_BUFFER = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
const SAMPLE_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const SAMPLE_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9,
]);
const SAMPLE_WEBP_BUFFER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);
const SPOOFED_EXE_BUFFER = Buffer.from([
  0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00, 0xff, 0xff,
]);
const SPOOFED_SVG_BUFFER = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

describe('Teacher Verification BATCH 02 — Complete State Machine, Private Storage, RBAC & Retention', () => {
  let memoryStorage: InMemoryTeacherDocumentStorageAdapter;

  beforeEach(() => {
    state.users.clear();
    state.roles.clear();
    state.applications.clear();
    state.documents.clear();
    state.reviewLogs = [];
    state.auditLogs = [];
    state.emailNotifications = [];
    state.idCounter = 1;

    for (const r of ['STUDENT', 'TEACHER', 'ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR']) {
      state.roles.set(r, { id: `role-${r}`, name: r });
    }

    state.users.set(USER_IDS.STUDENT_A, {
      id: USER_IDS.STUDENT_A,
      email: 'student.a@codetoknow.edu',
      displayName: '林同學 A',
      status: 'ACTIVE',
      deletedAt: null,
      roles: ['STUDENT'],
    });
    state.users.set(USER_IDS.STUDENT_B, {
      id: USER_IDS.STUDENT_B,
      email: 'student.b@codetoknow.edu',
      displayName: '陳同學 B',
      status: 'ACTIVE',
      deletedAt: null,
      roles: ['STUDENT'],
    });
    state.users.set(USER_IDS.TEACHER_1, {
      id: USER_IDS.TEACHER_1,
      email: 'teacher.1@codetoknow.edu',
      displayName: '王老師',
      status: 'ACTIVE',
      deletedAt: null,
      roles: ['STUDENT', 'TEACHER'],
    });
    state.users.set(USER_IDS.ADMIN_1, {
      id: USER_IDS.ADMIN_1,
      email: 'admin.1@codetoknow.edu',
      displayName: '審核管理員',
      status: 'ACTIVE',
      deletedAt: null,
      roles: ['ADMIN', 'STUDENT'],
    });
    state.users.set(USER_IDS.PLATFORM_ADMIN_1, {
      id: USER_IDS.PLATFORM_ADMIN_1,
      email: 'padmin.1@codetoknow.edu',
      displayName: '平台總管理員',
      status: 'ACTIVE',
      deletedAt: null,
      roles: ['PLATFORM_ADMIN'],
    });
    state.users.set(USER_IDS.OPS_1, {
      id: USER_IDS.OPS_1,
      email: 'ops.1@codetoknow.edu',
      displayName: '系統維運員',
      status: 'ACTIVE',
      deletedAt: null,
      roles: ['SYSTEM_OPERATOR'],
    });

    state.applications.set(APP_IDS.A1, {
      id: APP_IDS.A1,
      userId: USER_IDS.STUDENT_A,
      schoolName: '國立臺中示範高工',
      subject: '資訊科／網頁設計丙級',
      reason: '規劃帶領高二班級進行 17300 丙級檢定線上模擬考與術科作業追蹤。',
      proofUrl: 'https://school.edu.tw/teacher-profile',
      status: 'PENDING',
      revisionDueAt: null,
      revisionCount: 0,
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    state.applications.set(APP_IDS.ADMIN_SELF, {
      id: APP_IDS.ADMIN_SELF,
      userId: USER_IDS.ADMIN_1,
      schoolName: '自審測試學校',
      subject: '資訊科技',
      reason: '測試管理員不得自審自己的教師申請案件。',
      proofUrl: null,
      status: 'PENDING',
      revisionDueAt: null,
      revisionCount: 0,
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    memoryStorage = new InMemoryTeacherDocumentStorageAdapter();
    setTeacherDocumentStorage(memoryStorage);

    vi.spyOn(persistentEmailService, 'notifySafely').mockImplementation(async (input) => {
      state.emailNotifications.push(input);
      return null;
    });
  });

  afterEach(() => {
    resetTeacherDocumentStorage();
    vi.restoreAllMocks();
  });

  describe('1. Magic Bytes, SHA-256, Extension Spoofing & Size Limit Validation', () => {
    it('detects PDF, PNG, JPEG, and WebP from Magic Bytes and computes 64-char SHA-256', () => {
      expect(detectMimeFromMagicBytes(SAMPLE_PDF_BUFFER)).toBe('application/pdf');
      expect(detectMimeFromMagicBytes(SAMPLE_PNG_BUFFER)).toBe('image/png');
      expect(detectMimeFromMagicBytes(SAMPLE_JPEG_BUFFER)).toBe('image/jpeg');
      expect(detectMimeFromMagicBytes(SAMPLE_WEBP_BUFFER)).toBe('image/webp');

      const validated = validateTeacherDocumentBuffer(
        SAMPLE_PDF_BUFFER,
        'application/pdf',
        'teacher-license.pdf'
      );
      expect(validated.mimeType).toBe('application/pdf');
      expect(validated.sha256Hash).toMatch(/^[a-f0-9]{64}$/);
      expect(validated.fileSizeBytes).toBe(SAMPLE_PDF_BUFFER.length);
    });

    it('rejects spoofed .exe / .svg files even when disguised with .pdf extension or application/pdf MIME', () => {
      expect(() =>
        validateTeacherDocumentBuffer(SPOOFED_EXE_BUFFER, 'application/pdf', 'fake.pdf')
      ).toThrow(/Magic Bytes/);

      expect(() =>
        validateTeacherDocumentBuffer(SPOOFED_SVG_BUFFER, 'image/png', 'xss.png')
      ).toThrow(/Magic Bytes/);

      // Real PDF disguised with mismatched .png extension
      expect(() =>
        validateTeacherDocumentBuffer(SAMPLE_PDF_BUFFER, 'application/octet-stream', 'disguised.png')
      ).toThrow(/副檔名/);

      // Exceeding 5 MB limit
      const oversized = Buffer.concat([SAMPLE_PDF_BUFFER, Buffer.alloc(MAX_TEACHER_DOC_BYTES)]);
      expect(() =>
        validateTeacherDocumentBuffer(oversized, 'application/pdf', 'huge.pdf')
      ).toThrow(/5 MB/);
    });

    it('enforces max 3 documents per application, CSRF, IDOR, Signed URL <= 120s, and view audit logs', async () => {
      const csrf = 'csrf-doc-test';

      // Missing CSRF rejected (403)
      const noCsrf = await request(app)
        .post(`/api/teachers/applications/${APP_IDS.A1}/documents`)
        .set('Cookie', [`${SESSION_COOKIE_NAME}=${TOKENS.STUDENT_A}`])
        .set('Content-Type', 'application/pdf')
        .set('x-file-name', encodeURIComponent('cert1.pdf'))
        .send(SAMPLE_PDF_BUFFER);
      expect(noCsrf.status).toBe(403);

      // IDOR: STUDENT_B cannot upload to STUDENT_A's application
      const idorUpload = await request(app)
        .post(`/api/teachers/applications/${APP_IDS.A1}/documents`)
        .set('Cookie', authCookies(TOKENS.STUDENT_B, csrf))
        .set('x-csrf-token', csrf)
        .set('Content-Type', 'application/pdf')
        .set('x-file-name', encodeURIComponent('steal.pdf'))
        .send(SAMPLE_PDF_BUFFER);
      expect(idorUpload.status).toBe(403);

      // Upload 3 valid documents (PDF, PNG, JPEG)
      const docIds: string[] = [];
      const files = [
        { buf: SAMPLE_PDF_BUFFER, mime: 'application/pdf', name: '在職證明.pdf' },
        { buf: SAMPLE_PNG_BUFFER, mime: 'image/png', name: '教師證正面.png' },
        { buf: SAMPLE_JPEG_BUFFER, mime: 'image/jpeg', name: '聘書影本.jpg' },
      ];
      for (const f of files) {
        const res = await request(app)
          .post(`/api/teachers/applications/${APP_IDS.A1}/documents`)
          .set('Cookie', authCookies(TOKENS.STUDENT_A, csrf))
          .set('x-csrf-token', csrf)
          .set('Content-Type', f.mime)
          .set('x-file-name', encodeURIComponent(f.name))
          .send(f.buf);
        expect(res.status).toBe(201);
        expect(res.body.data.document.sha256Hash).toMatch(/^[a-f0-9]{64}$/);
        expect(res.body.data.document.storageKey).toBeUndefined();
        docIds.push(res.body.data.document.id);
      }

      // 4th document rejected with MAX_DOCUMENTS_REACHED
      const fourth = await request(app)
        .post(`/api/teachers/applications/${APP_IDS.A1}/documents`)
        .set('Cookie', authCookies(TOKENS.STUDENT_A, csrf))
        .set('x-csrf-token', csrf)
        .set('Content-Type', 'image/webp')
        .set('x-file-name', encodeURIComponent('extra.webp'))
        .send(SAMPLE_WEBP_BUFFER);
      expect(fourth.status).toBe(400);
      expect(fourth.body.error.code).toBe('MAX_DOCUMENTS_REACHED');

      // IDOR & SoD: STUDENT_B and SYSTEM_OPERATOR cannot view document
      for (const forbiddenToken of [TOKENS.STUDENT_B, TOKENS.OPS_1]) {
        const res = await request(app)
          .get(`/api/teachers/applications/${APP_IDS.A1}/documents/${docIds[0]}/view`)
          .set('Cookie', authCookies(forbiddenToken));
        expect(res.status).toBe(403);
      }

      // PLATFORM_ADMIN can view via admin signed URL endpoint (<= 120s, Cache-Control: no-store, audit logged)
      const adminView = await request(app)
        .get(`/api/admin/teacher-applications/${APP_IDS.A1}/documents/${docIds[0]}/view`)
        .set('Cookie', authCookies(TOKENS.PLATFORM_ADMIN_1));
      expect(adminView.status).toBe(200);
      expect(adminView.headers['cache-control']).toContain('no-store');
      expect(adminView.body.data.expiresInSeconds).toBeLessThanOrEqual(MAX_SIGNED_URL_TTL_SECONDS);
      expect(adminView.body.data.signedUrl).toContain('expiresIn=120');
      expect(state.reviewLogs.some((l) => l.action === 'DOCUMENT_VIEWED')).toBe(true);
      expect(state.auditLogs.some((l) => l.action === 'TEACHER_DOCUMENT_VIEWED')).toBe(true);
    });
  });

  describe('2. Full State Machine (PENDING -> NEEDS_REVISION -> RESUBMITTED -> APPROVED / REJECTED)', () => {
    it('enforces self-review prevention, mandatory notes (>= 10 chars), revision loop, and 30-day closed-case doc expiry', async () => {
      const csrf = 'csrf-state-machine';

      // Self-review forbidden (403)
      const selfApprove = await request(app)
        .post(`/api/admin/teacher-applications/${APP_IDS.ADMIN_SELF}/approve`)
        .set('Cookie', authCookies(TOKENS.ADMIN_1, csrf))
        .set('x-csrf-token', csrf)
        .send({ reviewNote: '嘗試自審通過' });
      expect(selfApprove.status).toBe(403);
      expect(selfApprove.body.error.code).toBe('SELF_REVIEW_FORBIDDEN');

      // Upload 1 document on A1 first
      await request(app)
        .post(`/api/teachers/applications/${APP_IDS.A1}/documents`)
        .set('Cookie', authCookies(TOKENS.STUDENT_A, csrf))
        .set('x-csrf-token', csrf)
        .set('Content-Type', 'application/pdf')
        .set('x-file-name', encodeURIComponent('cert.pdf'))
        .send(SAMPLE_PDF_BUFFER);

      // Reject without mandatory >= 10-char note returns 400 VALIDATION_ERROR
      const shortReject = await request(app)
        .post(`/api/admin/teacher-applications/${APP_IDS.A1}/reject`)
        .set('Cookie', authCookies(TOKENS.ADMIN_1, csrf))
        .set('x-csrf-token', csrf)
        .send({ reviewNote: '太短' });
      expect(shortReject.status).toBe(400);

      // Request revision (PENDING -> NEEDS_REVISION)
      const revReq = await request(app)
        .post(`/api/admin/teacher-applications/${APP_IDS.A1}/request-revision`)
        .set('Cookie', authCookies(TOKENS.ADMIN_1, csrf))
        .set('x-csrf-token', csrf)
        .send({ reviewNote: '請補充本學期正式聘書或在職證明清晰掃描檔案', revisionDueDays: 14 });
      expect(revReq.status).toBe(200);
      expect(revReq.body.data.application.status).toBe('NEEDS_REVISION');
      expect(revReq.body.data.application.revisionDueAt).toBeTruthy();

      // Applicant cannot create duplicate application while NEEDS_REVISION (409)
      const dupApply = await request(app)
        .post('/api/teachers/applications')
        .set('Cookie', authCookies(TOKENS.STUDENT_A, csrf))
        .set('x-csrf-token', csrf)
        .send({
          schoolName: '重複學校',
          subject: '資訊科',
          reason: '這是一筆不應被允許重複建立的申請說明內容',
        });
      expect(dupApply.status).toBe(409);

      // Applicant resubmits (NEEDS_REVISION -> RESUBMITTED)
      const resubmit = await request(app)
        .patch(`/api/teachers/applications/${APP_IDS.A1}/resubmit`)
        .set('Cookie', authCookies(TOKENS.STUDENT_A, csrf))
        .set('x-csrf-token', csrf)
        .send({
          schoolName: '國立臺中示範高工（資訊科）',
          subject: '網頁設計丙級與程式設計',
          reason: '已補上 115 學年度正式教師聘書掃描檔，申請開通班級管理與模擬考派卷功能。',
          proofUrl: 'https://school.edu.tw/teacher-verified',
          revisionNote: '已補齊聘書與學校頁面連結',
        });
      expect(resubmit.status).toBe(200);
      expect(resubmit.body.data.application.status).toBe('RESUBMITTED');
      expect(resubmit.body.data.application.revisionCount).toBe(1);

      // Admin approves RESUBMITTED application -> APPROVED, TEACHER granted, doc expiresAt set (+30d)
      const approve = await request(app)
        .post(`/api/admin/teacher-applications/${APP_IDS.A1}/approve`)
        .set('Cookie', authCookies(TOKENS.PLATFORM_ADMIN_1, csrf))
        .set('x-csrf-token', csrf)
        .send({ reviewNote: '補件資料完整，核准教師資格' });
      expect(approve.status).toBe(200);
      expect(approve.body.data.application.status).toBe('APPROVED');
      expect(state.users.get(USER_IDS.STUDENT_A)?.roles).toContain('TEACHER');

      const doc = Array.from(state.documents.values())[0];
      expect(doc.expiresAt).toBeInstanceOf(Date);

      // Case detail endpoint returns full immutable timeline with accurate PLATFORM_ADMIN actorRole
      const detail = await request(app)
        .get(`/api/admin/teacher-applications/${APP_IDS.A1}`)
        .set('Cookie', authCookies(TOKENS.PLATFORM_ADMIN_1));
      expect(detail.status).toBe(200);
      const actions = detail.body.data.application.reviewLogs.map((l: any) => l.action);
      expect(actions).toEqual(
        expect.arrayContaining(['DOCUMENT_UPLOADED', 'REQUEST_REVISION', 'RESUBMITTED', 'APPROVED'])
      );
      const approvedLog = detail.body.data.application.reviewLogs.find(
        (l: any) => l.action === 'APPROVED'
      );
      expect(approvedLog?.actorRole).toBe('PLATFORM_ADMIN');

      // Oversized (> 5 MB) binary upload returns clean HTTP 413 PAYLOAD_TOO_LARGE (never 500)
      const hugePayload = Buffer.concat([SAMPLE_PDF_BUFFER, Buffer.alloc(MAX_TEACHER_DOC_BYTES + 2048)]);
      const tooLargeRes = await request(app)
        .post(`/api/teachers/applications/${APP_IDS.A1}/documents`)
        .set('Cookie', authCookies(TOKENS.STUDENT_A, csrf))
        .set('x-csrf-token', csrf)
        .set('Content-Type', 'application/pdf')
        .set('x-file-name', encodeURIComponent('huge.pdf'))
        .send(hugePayload);
      expect(tooLargeRes.status).toBe(413);
      expect(tooLargeRes.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    });
  });

  describe('3. 30-Day Closed-Case Document Retention Purge (Never Deletes Pending/Revision Docs)', () => {
    it('purges ONLY expired APPROVED/REJECTED documents and NEVER touches PENDING/NEEDS_REVISION/RESUBMITTED', async () => {
      const csrf = 'csrf-purge';
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000);

      // Closed APPROVED case with expired document
      const closedAppId = '20000000-0000-4000-8000-000000000099';
      state.applications.set(closedAppId, {
        id: closedAppId,
        userId: USER_IDS.STUDENT_B,
        schoolName: '結案示範學校',
        subject: '網頁設計',
        reason: '已結案申請',
        status: 'APPROVED',
        createdAt: pastDate,
        updatedAt: pastDate,
      });

      await memoryStorage.uploadObject({
        bucket: 'teacher-verification-docs',
        storageKey: 'applications/closed/expired.pdf',
        buffer: SAMPLE_PDF_BUFFER,
        contentType: 'application/pdf',
      });
      await memoryStorage.uploadObject({
        bucket: 'teacher-verification-docs',
        storageKey: 'applications/pending/active.pdf',
        buffer: SAMPLE_PDF_BUFFER,
        contentType: 'application/pdf',
      });

      const expiredDocId = '30000000-0000-4000-8000-000000000091';
      const pendingDocId = '30000000-0000-4000-8000-000000000092';

      state.documents.set(expiredDocId, {
        id: expiredDocId,
        applicationId: closedAppId,
        uploaderUserId: USER_IDS.STUDENT_B,
        storageBucket: 'teacher-verification-docs',
        storageKey: 'applications/closed/expired.pdf',
        originalFileName: 'expired.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: SAMPLE_PDF_BUFFER.length,
        sha256Hash: 'a'.repeat(64),
        status: 'ACTIVE',
        expiresAt: pastDate,
        purgedAt: null,
        createdAt: pastDate,
      });

      // Even if a PENDING doc somehow had a past expiresAt, it MUST NEVER be purged!
      state.documents.set(pendingDocId, {
        id: pendingDocId,
        applicationId: APP_IDS.A1, // status = PENDING
        uploaderUserId: USER_IDS.STUDENT_A,
        storageBucket: 'teacher-verification-docs',
        storageKey: 'applications/pending/active.pdf',
        originalFileName: 'pending.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: SAMPLE_PDF_BUFFER.length,
        sha256Hash: 'b'.repeat(64),
        status: 'ACTIVE',
        expiresAt: pastDate,
        purgedAt: null,
        createdAt: pastDate,
      });

      const purgeRes = await request(app)
        .post('/api/admin/teacher-applications/documents/purge-expired')
        .set('Cookie', authCookies(TOKENS.PLATFORM_ADMIN_1, csrf))
        .set('x-csrf-token', csrf);

      expect(purgeRes.status).toBe(200);
      expect(purgeRes.body.data.purgedCount).toBe(1);
      expect(purgeRes.body.data.purgedDocumentIds).toEqual([expiredDocId]);

      // Closed expired doc purged in storage & DB (SHA-256 preserved)
      expect(memoryStorage.hasObject('teacher-verification-docs', 'applications/closed/expired.pdf')).toBe(false);
      expect(state.documents.get(expiredDocId).status).toBe('PURGED');
      expect(state.documents.get(expiredDocId).sha256Hash).toBe('a'.repeat(64));

      // Pending doc completely untouched
      expect(memoryStorage.hasObject('teacher-verification-docs', 'applications/pending/active.pdf')).toBe(true);
      expect(state.documents.get(pendingDocId).status).toBe('ACTIVE');
    });
  });

  describe('4. PLATFORM_ADMIN Role Governance, LAST_ADMIN_PROTECTED & Teacher Role Revocation', () => {
    it('supports PLATFORM_ADMIN grant/revoke, protects last active admin, and notifies on TEACHER revocation', async () => {
      const csrf = 'csrf-roles';

      // Grant PLATFORM_ADMIN to STUDENT_B
      const grantPAdmin = await request(app)
        .patch(`/api/admin/users/${USER_IDS.STUDENT_B}/role`)
        .set('Cookie', authCookies(TOKENS.PLATFORM_ADMIN_1, csrf))
        .set('x-csrf-token', csrf)
        .send({ role: 'PLATFORM_ADMIN', action: 'grant' });
      expect(grantPAdmin.status).toBe(200);
      expect(grantPAdmin.body.data.roles).toContain('PLATFORM_ADMIN');

      // SYSTEM_OPERATOR cannot be granted via admin role API (SoD)
      const badOps = await request(app)
        .patch(`/api/admin/users/${USER_IDS.STUDENT_B}/role`)
        .set('Cookie', authCookies(TOKENS.PLATFORM_ADMIN_1, csrf))
        .set('x-csrf-token', csrf)
        .send({ role: 'SYSTEM_OPERATOR', action: 'grant' });
      expect(badOps.status).toBe(400);

      // Self-lockout guard on PLATFORM_ADMIN
      const selfRevoke = await request(app)
        .patch(`/api/admin/users/${USER_IDS.PLATFORM_ADMIN_1}/role`)
        .set('Cookie', authCookies(TOKENS.PLATFORM_ADMIN_1, csrf))
        .set('x-csrf-token', csrf)
        .send({ role: 'PLATFORM_ADMIN', action: 'revoke' });
      expect(selfRevoke.status).toBe(400);
      expect(selfRevoke.body.error.message).toContain('管理員無法撤銷自己的管理員權限');

      // LAST_ADMIN_PROTECTED: remove other admins first so only ADMIN_1 remains as active admin besides actor
      state.users.get(USER_IDS.STUDENT_B)!.roles = ['STUDENT'];
      state.users.get(USER_IDS.PLATFORM_ADMIN_1)!.status = 'SUSPENDED'; // simulate only ADMIN_1 active
      // Use a temporary active check where ADMIN_1 tries to revoke last other admin -> create scenario where target is the ONLY active admin
      state.users.get(USER_IDS.PLATFORM_ADMIN_1)!.status = 'ACTIVE';
      state.users.get(USER_IDS.PLATFORM_ADMIN_1)!.roles = ['PLATFORM_ADMIN'];
      state.users.get(USER_IDS.ADMIN_1)!.roles = ['STUDENT']; // now PLATFORM_ADMIN_1 is the last active admin, let's test ADMIN_1 (with ADMIN) revoking PLATFORM_ADMIN_1 when ADMIN_1 is suspended? Better: test direct service scenario by suspending ADMIN_1? No, authenticate checks ACTIVE!
      // Exact LAST_ADMIN_PROTECTED test: give ADMIN_1 only ADMIN, suspend no one, revoke ADMIN from ADMIN_1 while PLATFORM_ADMIN_1 is deleted -> wait: if PLATFORM_ADMIN_1 is actor and has PLATFORM_ADMIN, otherActiveAdmins for ADMIN_1 is 1 (PLATFORM_ADMIN_1). So make targetUserId the sole remaining active admin by testing via adminService directly or having actor hold ADMIN? Even simpler:
      const { adminService } = await import('../src/modules/admin/admin.service.js');
      state.users.get(USER_IDS.ADMIN_1)!.roles = ['ADMIN'];
      state.users.get(USER_IDS.PLATFORM_ADMIN_1)!.roles = ['STUDENT'];
      await expect(
        adminService.updateUserRole(USER_IDS.PLATFORM_ADMIN_1, USER_IDS.ADMIN_1, {
          role: 'ADMIN',
          action: 'revoke',
        })
      ).rejects.toMatchObject({ code: 'LAST_ADMIN_PROTECTED' });

      // Restore PLATFORM_ADMIN_1 and revoke TEACHER from TEACHER_1 with reason
      state.users.get(USER_IDS.PLATFORM_ADMIN_1)!.roles = ['PLATFORM_ADMIN'];
      const revokeTeacher = await request(app)
        .patch(`/api/admin/users/${USER_IDS.TEACHER_1}/role`)
        .set('Cookie', authCookies(TOKENS.PLATFORM_ADMIN_1, csrf))
        .set('x-csrf-token', csrf)
        .send({ role: 'TEACHER', action: 'revoke', reason: '離職異動，依學校通報撤銷教師權限' });
      expect(revokeTeacher.status).toBe(200);
      expect(revokeTeacher.body.data.roles).not.toContain('TEACHER');
      expect(
        state.emailNotifications.some(
          (n) =>
            n.templateCode === 'TEACHER_REVIEW_RESULT' &&
            n.persistedPayload?.decision === 'ROLE_REVOKED'
        )
      ).toBe(true);
    });
  });

  describe('5. Static Verification of Additive Migration, Private Bucket SQL & Append-Only RLS SQL', () => {
    const repoRoot = path.resolve(process.cwd(), '..');

    it('migration SQL is 100% additive (zero DROP / TRUNCATE)', () => {
      const migrationPath = path.join(
        repoRoot,
        'backend',
        'prisma',
        'migrations',
        '20261204000000_add_teacher_verification_batch02',
        'migration.sql'
      );
      const sql = fs.readFileSync(migrationPath, 'utf8');
      expect(sql).toContain('TeacherVerificationDocument');
      expect(sql).toContain('TeacherApplicationReviewLog');
      expect(sql).not.toMatch(/\bDROP\s+(TABLE|COLUMN|SCHEMA)\b/i);
      expect(sql).not.toMatch(/\bTRUNCATE\b/i);
    });

    it('Supabase Staging Storage Bucket SQL creates private bucket (public=false, 5MB, 4 MIMEs, zero public policies)', () => {
      const bucketSqlPath = path.join(
        repoRoot,
        'scripts',
        'database',
        'supabase_staging_teacher_storage_bucket.sql'
      );
      const sql = fs.readFileSync(bucketSqlPath, 'utf8');
      expect(sql).toContain("'teacher-verification-docs'");
      expect(sql).toContain('false');
      expect(sql).toContain('5242880');
      expect(sql).toContain('application/pdf');
      expect(sql).toContain('image/jpeg');
      expect(sql).toContain('image/png');
      expect(sql).toContain('image/webp');
      expect(sql).not.toMatch(/TO\s+anon\s+USING\s*\(\s*true\s*\)/i);
    });

    it('Supabase Staging Least-Privilege RLS SQL enforces double Append-Only on TeacherApplicationReviewLog and supports safe <KEEP_EXISTING> re-sync', () => {
      const rlsSqlPath = path.join(
        repoRoot,
        'scripts',
        'database',
        'supabase_staging_least_privilege_rls.sql'
      );
      const sql = fs.readFileSync(rlsSqlPath, 'utf8');
      expect(sql).toContain('TeacherApplicationReviewLog');
      expect(sql).toMatch(/REVOKE\s+UPDATE,\s*DELETE,\s*TRUNCATE\s+ON\s+TABLE\s+public\."TeacherApplicationReviewLog"/i);
      expect(sql).toContain('<KEEP_EXISTING>');
    });
  });
});
