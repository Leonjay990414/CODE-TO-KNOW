import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';

const IDS = {
  PLATFORM_ADMIN: '10000000-0000-4000-8000-000000000001',
  ADMIN: '10000000-0000-4000-8000-000000000002',
  OPS: '10000000-0000-4000-8000-000000000003',
  TEACHER: '10000000-0000-4000-8000-000000000004',
  STUDENT: '10000000-0000-4000-8000-000000000005',
  HTML_ID: '20000000-0000-4000-8000-000000000010',
  QUESTION_OFFICIAL: '30000000-0000-4000-8000-000000000020',
  QUESTION_SUPP: '30000000-0000-4000-8000-000000000021',
};

const TOKENS = {
  PLATFORM_ADMIN: 'tok-padmin',
  ADMIN: 'tok-admin',
  OPS: 'tok-ops',
  TEACHER: 'tok-teacher',
  STUDENT: 'tok-student',
};

function hashTok(raw: string) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

const state = {
  users: new Map<string, any>(),
  sessions: new Map<string, any>(),
  htmlMaterials: new Map<string, any>(),
  htmlFiles: new Map<string, any[]>(),
  questions: new Map<string, any>(),
  gameConfigs: new Map<string, any>(),
  backupRecords: [] as any[],
  deploymentLogs: [] as any[],
  auditLogs: [] as any[],
  securityEvents: [] as any[],
};

function seedState() {
  state.users.clear();
  state.sessions.clear();
  state.htmlMaterials.clear();
  state.htmlFiles.clear();
  state.questions.clear();
  state.gameConfigs.clear();
  state.backupRecords.length = 0;
  state.deploymentLogs.length = 0;
  state.auditLogs.length = 0;
  state.securityEvents.length = 0;

  const baseUsers = [
    { id: IDS.PLATFORM_ADMIN, email: 'padmin@ctk.test', displayName: 'Platform Admin', role: 'PLATFORM_ADMIN', tok: TOKENS.PLATFORM_ADMIN },
    { id: IDS.ADMIN, email: 'admin@ctk.test', displayName: 'Normal Admin', role: 'ADMIN', tok: TOKENS.ADMIN },
    { id: IDS.OPS, email: 'ops@ctk.test', displayName: 'System Ops', role: 'SYSTEM_OPERATOR', tok: TOKENS.OPS },
    { id: IDS.TEACHER, email: 'teacher@ctk.test', displayName: 'Teacher User', role: 'TEACHER', tok: TOKENS.TEACHER },
    { id: IDS.STUDENT, email: 'student@ctk.test', displayName: 'Student User', role: 'STUDENT', tok: TOKENS.STUDENT },
  ];

  for (const u of baseUsers) {
    state.users.set(u.id, {
      id: u.id,
      email: u.email,
      displayName: u.displayName,
      avatarUrl: null,
      status: 'ACTIVE',
      deletedAt: null,
      roles: [{ role: { name: u.role } }],
    });
    state.sessions.set(hashTok(u.tok), {
      id: `sess-${u.id}`,
      tokenHash: hashTok(u.tok),
      userId: u.id,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 3600_000),
    });
  }

  state.questions.set(IDS.QUESTION_OFFICIAL, {
    id: IDS.QUESTION_OFFICIAL,
    subjectId: 'sub-1',
    officialNumber: 12,
    questionText: '官方試題 12 原始題幹內容測試',
    codeSnippet: null,
    imageUrl: null,
    questionType: 'SINGLE_CHOICE',
    difficulty: 'MEDIUM',
    correctAnswer: 'A',
    explanation: '原始解析',
    sourceName: '勞動部技能檢定中心 173003A17 測試參考資料',
    sourceVersion: '113/114年版',
    sourceOrigin: 'OFFICIAL_SOURCE',
    reviewStatus: 'APPROVED',
    version: 1,
    status: 'ACTIVE',
    options: [
      { id: 'opt-1', key: 'A', text: '選項A', displayOrder: 1 },
      { id: 'opt-2', key: 'B', text: '選項B', displayOrder: 2 },
    ],
  });

  state.questions.set(IDS.QUESTION_SUPP, {
    id: IDS.QUESTION_SUPP,
    subjectId: 'sub-1',
    officialNumber: null,
    questionText: '平台補編自訂試題內容測試',
    codeSnippet: null,
    imageUrl: null,
    questionType: 'SINGLE_CHOICE',
    difficulty: 'EASY',
    correctAnswer: 'B',
    explanation: '補編解析',
    sourceName: '管理員自訂補編題目 (admin_curated)',
    sourceVersion: 'admin_curated',
    sourceOrigin: 'PLATFORM_SUPPLEMENT',
    reviewStatus: 'APPROVED',
    version: 1,
    status: 'ACTIVE',
    options: [
      { id: 'opt-3', key: 'A', text: '選項A', displayOrder: 1 },
      { id: 'opt-4', key: 'B', text: '選項B', displayOrder: 2 },
    ],
  });

  state.htmlMaterials.set(IDS.HTML_ID, {
    id: IDS.HTML_ID,
    slug: 'demo-sandbox-pack',
    title: '隔離沙盒測試教材',
    category: 'LESSON',
    description: 'Testing null origin sandbox',
    entryFile: 'index.html',
    status: 'PUBLISHED',
    accessLevel: 'PUBLIC',
    version: 1,
    totalBytes: 42,
    fileCount: 1,
    filesManifestJson: [{ relativePath: 'index.html', mimeType: 'text/html; charset=utf-8', sizeBytes: 42 }],
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  state.htmlFiles.set(IDS.HTML_ID, [
    {
      id: 'hf-1',
      materialId: IDS.HTML_ID,
      relativePath: 'index.html',
      mimeType: 'text/html; charset=utf-8',
      encoding: 'utf8',
      contentText: '<!doctype html><html><body><h1>Sandbox Safe</h1></body></html>',
      sizeBytes: 60,
      sha256Hash: 'abc',
    },
  ]);

  for (const gt of ['puzzle', 'css', 'bug-hunter', 'quiz-rush', 'web-builder']) {
    state.gameConfigs.set(gt, {
      id: `gc-${gt}`,
      gameType: gt,
      gameName: gt.toUpperCase(),
      isEnabled: true,
      timeLimitSeconds: gt === 'quiz-rush' ? 10 : 0,
      tolerancePercentage: gt === 'css' ? 5 : 0,
      scoreMultiplier: 1.0,
      levelCount: 4,
      questionCount: 10,
      paramsJson: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
}

vi.mock('../src/config/database.js', () => {
  const txMock: any = {
    session: {
      findUnique: vi.fn(async ({ where }: any) => {
        const s = state.sessions.get(where.tokenHash);
        if (!s) return null;
        const user = state.users.get(s.userId);
        return { ...s, user };
      }),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    user: {
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.id) return state.users.get(where.id) || null;
        return null;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const u = state.users.get(where.id);
        Object.assign(u, data);
        return u;
      }),
      count: vi.fn(async () => 2),
    },
    question: {
      findUnique: vi.fn(async ({ where }: any) => state.questions.get(where.id) || null),
      findMany: vi.fn(async () => Array.from(state.questions.values())),
      update: vi.fn(async ({ where, data }: any) => {
        const q = state.questions.get(where.id);
        Object.assign(q, data);
        return q;
      }),
      count: vi.fn(async () => state.questions.size),
    },
    questionRevision: {
      create: vi.fn(async () => ({ id: 'rev-1' })),
      findMany: vi.fn(async () => []),
    },
    questionOption: {
      count: vi.fn(async () => 4),
      deleteMany: vi.fn(async () => ({ count: 0 })),
      createMany: vi.fn(async () => ({ count: 0 })),
    },
    questionExplanationRecord: {
      count: vi.fn(async () => 0),
    },
    systemSetting: {
      count: vi.fn(async () => 0),
      findMany: vi.fn(async () => []),
      findUnique: vi.fn(async () => null),
      upsert: vi.fn(async ({ where, create, update }: any) => ({ key: where.key, ...(create || update) })),
    },
    systemAlert: {
      findMany: vi.fn(async () => []),
      count: vi.fn(async () => 0),
    },
    securityEvent: {
      create: vi.fn(async ({ data }: any) => {
        state.securityEvents.push(data);
        return { id: 'sec-1', ...data };
      }),
      findMany: vi.fn(async () => state.securityEvents),
      count: vi.fn(async () => state.securityEvents.length),
    },
    auditLog: {
      create: vi.fn(async ({ data }: any) => {
        state.auditLogs.push(data);
        return { id: 'aud-1', ...data };
      }),
      findMany: vi.fn(async () => state.auditLogs),
      count: vi.fn(async () => state.auditLogs.length),
    },
    htmlMaterial: {
      findMany: vi.fn(async () => Array.from(state.htmlMaterials.values())),
      findUnique: vi.fn(async ({ where }: any) => {
        if (where.id) return state.htmlMaterials.get(where.id) || null;
        if (where.slug) {
          return Array.from(state.htmlMaterials.values()).find((m) => m.slug === where.slug) || null;
        }
        return null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = '20000000-0000-4000-8000-000000000099';
        const row = { id, ...data, createdAt: new Date(), updatedAt: new Date() };
        state.htmlMaterials.set(id, row);
        if (data.files?.create) {
          state.htmlFiles.set(id, data.files.create);
        }
        return row;
      }),
      delete: vi.fn(async ({ where }: any) => {
        state.htmlMaterials.delete(where.id);
        return { id: where.id };
      }),
      count: vi.fn(async () => state.htmlMaterials.size),
    },
    htmlMaterialFile: {
      findUnique: vi.fn(async ({ where }: any) => {
        const key = where.materialId_relativePath;
        const files = state.htmlFiles.get(key.materialId) || [];
        return files.find((f) => f.relativePath === key.relativePath) || null;
      }),
    },
    gameConfigSetting: {
      count: vi.fn(async () => state.gameConfigs.size),
      findMany: vi.fn(async () => Array.from(state.gameConfigs.values())),
      findUnique: vi.fn(async ({ where }: any) => state.gameConfigs.get(where.gameType) || null),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const cur = state.gameConfigs.get(where.gameType);
        const next = cur ? { ...cur, ...update } : { id: `gc-${where.gameType}`, ...create, updatedAt: new Date() };
        state.gameConfigs.set(where.gameType, next);
        return next;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const cur = state.gameConfigs.get(where.gameType);
        Object.assign(cur, data, { updatedAt: new Date() });
        return cur;
      }),
    },
    gamePlaySession: {
      groupBy: vi.fn(async () => []),
      findMany: vi.fn(async () => []),
    },
    backupRecord: {
      findMany: vi.fn(async () => state.backupRecords),
      create: vi.fn(async ({ data }: any) => {
        const rec = { id: 'bkp-1', createdAt: new Date(), ...data };
        state.backupRecords.unshift(rec);
        return rec;
      }),
    },
    deploymentLog: {
      findMany: vi.fn(async () => state.deploymentLogs),
      create: vi.fn(async ({ data }: any) => {
        const rec = { id: 'dep-1', createdAt: new Date(), ...data };
        state.deploymentLogs.unshift(rec);
        return rec;
      }),
    },
    announcement: {
      count: vi.fn(async () => 0),
    },
    $queryRaw: vi.fn(async () => [{ '?column?': 1 }]),
    $queryRawUnsafe: vi.fn(async () => []),
    $transaction: vi.fn(async (cbOrArr: any) => (typeof cbOrArr === 'function' ? cbOrArr(txMock) : cbOrArr)),
  };

  return { prisma: txMock };
});

import { app } from '../src/app.js';
import { sanitizeHtmlPackageRelativePath } from '../src/modules/admin/admin-extended.service.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME } from '../src/middleware/csrf.js';

function authCookies(token: string, csrf = 'csrf-ctk-admin-01') {
  return [`${SESSION_COOKIE_NAME}=${token}`, `${CSRF_COOKIE_NAME}=${csrf}`];
}

describe('CTK-ADMIN-CORE-01: RBAC Boundaries, Privilege Escalation, Sandbox Isolation & DB Governance', () => {
  beforeEach(() => {
    seedState();
  });

  it('enforces strict RBAC separation across STUDENT, TEACHER, ADMIN, PLATFORM_ADMIN & SYSTEM_OPERATOR', async () => {
    const csrf = 'csrf-ctk-admin-01';

    // STUDENT & TEACHER forbidden from admin endpoints
    for (const tok of [TOKENS.STUDENT, TOKENS.TEACHER]) {
      const res = await request(app).get('/api/admin/users').set('Cookie', authCookies(tok, csrf));
      expect(res.status).toBe(403);
    }

    // SYSTEM_OPERATOR allowed on Ops/Health/Backups-List/Security, strictly FORBIDDEN on PII/Users/Questions/HTML/Roles
    const opsAllowed = await request(app)
      .get('/api/admin/system/backups')
      .set('Cookie', authCookies(TOKENS.OPS, csrf));
    expect(opsAllowed.status).toBe(200);

    for (const forbiddenPath of [
      '/api/admin/users',
      `/api/admin/students/${IDS.STUDENT}/detail`,
      '/api/admin/html-materials',
      '/api/admin/game-configs',
      '/api/admin/roles',
    ]) {
      const r = await request(app).get(forbiddenPath).set('Cookie', authCookies(TOKENS.OPS, csrf));
      expect(r.status).toBe(403);
    }

    // Ordinary ADMIN forbidden on PLATFORM_ADMIN-only routes (/roles, /users/:id/role, /settings/:key, POST /system/backups)
    const adminRolesRes = await request(app).get('/api/admin/roles').set('Cookie', authCookies(TOKENS.ADMIN, csrf));
    expect(adminRolesRes.status).toBe(403);

    const adminGrantRes = await request(app)
      .patch(`/api/admin/users/${IDS.STUDENT}/role`)
      .set('Cookie', authCookies(TOKENS.ADMIN, csrf))
      .set('x-csrf-token', csrf)
      .send({ role: 'ADMIN', action: 'grant' });
    expect(adminGrantRes.status).toBe(403);

    const adminBackupRes = await request(app)
      .post('/api/admin/system/backups')
      .set('Cookie', authCookies(TOKENS.ADMIN, csrf))
      .set('x-csrf-token', csrf)
      .send({ backupType: 'QUESTION_BANK_SNAPSHOT' });
    expect(adminBackupRes.status).toBe(403);

    // Ordinary ADMIN cannot suspend/disable a PLATFORM_ADMIN account (privilege escalation blocked + logged!)
    const escalateStatus = await request(app)
      .patch(`/api/admin/users/${IDS.PLATFORM_ADMIN}/status`)
      .set('Cookie', authCookies(TOKENS.ADMIN, csrf))
      .set('x-csrf-token', csrf)
      .send({ status: 'SUSPENDED' });
    expect(escalateStatus.status).toBe(403);
    expect(state.securityEvents.some((e) => e.eventType === 'RBAC_PRIVILEGE_ESCALATION_BLOCKED')).toBe(true);

    // PLATFORM_ADMIN succeeds on creating verified metadata snapshot backup (never raw SQL/PII dump)
    const padminBackup = await request(app)
      .post('/api/admin/system/backups')
      .set('Cookie', authCookies(TOKENS.PLATFORM_ADMIN, csrf))
      .set('x-csrf-token', csrf)
      .send({ backupType: 'QUESTION_BANK_SNAPSHOT' });
    expect(padminBackup.status).toBe(201);
    expect(padminBackup.body.data.record.checksumSha256).toBeTruthy();
  });

  it('protects official 17300 questions from casual core stem/answer mutation while allowing supplement edits', async () => {
    const csrf = 'csrf-ctk-admin-01';

    const blockedOfficial = await request(app)
      .patch(`/api/admin/questions/${IDS.QUESTION_OFFICIAL}`)
      .set('Cookie', authCookies(TOKENS.ADMIN, csrf))
      .set('x-csrf-token', csrf)
      .send({ questionText: '試圖竄改官方正式試題題幹' });
    expect(blockedOfficial.status).toBe(403);
    expect(blockedOfficial.body.error.code).toBe('OFFICIAL_SOURCE_PROTECTED');

    const allowedOfficialNote = await request(app)
      .patch(`/api/admin/questions/${IDS.QUESTION_OFFICIAL}`)
      .set('Cookie', authCookies(TOKENS.ADMIN, csrf))
      .set('x-csrf-token', csrf)
      .send({ explanation: '更新後的深度教學解析補充內容' });
    expect(allowedOfficialNote.status).toBe(200);

    const allowedSuppEdit = await request(app)
      .patch(`/api/admin/questions/${IDS.QUESTION_SUPP}`)
      .set('Cookie', authCookies(TOKENS.ADMIN, csrf))
      .set('x-csrf-token', csrf)
      .send({ questionText: '更新後的補編題幹內容測試' });
    expect(allowedSuppEdit.status).toBe(200);
  });

  it('validates HTML bundle paths strictly and serves HTML files in null-origin CSP sandbox without allow-same-origin', async () => {
    expect(() => sanitizeHtmlPackageRelativePath('../secret.html')).toThrow();
    expect(() => sanitizeHtmlPackageRelativePath('.env')).toThrow();
    expect(() => sanitizeHtmlPackageRelativePath('bad\\path.html')).toThrow();
    expect(() => sanitizeHtmlPackageRelativePath('payload.exe')).toThrow();
    expect(sanitizeHtmlPackageRelativePath('/css/main.css')).toBe('css/main.css');

    // Public render of PUBLISHED HTML package must carry strict CSP sandbox WITHOUT allow-same-origin
    const res = await request(app).get('/api/resources/html/demo-sandbox-pack/index.html');
    expect(res.status).toBe(200);
    expect(res.headers['content-security-policy']).toBe(
      'sandbox allow-scripts allow-forms allow-modals allow-popups'
    );
    expect(res.headers['content-security-policy']).not.toContain('allow-same-origin');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.text).toContain('Sandbox Safe');

    // Switch material to AUTHENTICATED and verify anonymous requests are rejected fail-closed
    state.htmlMaterials.get(IDS.HTML_ID)!.accessLevel = 'AUTHENTICATED';
    const guestMeta = await request(app).get('/api/resources/html/demo-sandbox-pack/meta');
    expect(guestMeta.status).toBe(403);
    expect(guestMeta.body.error.code).toBe('AUTHENTICATION_REQUIRED');

    const studentMeta = await request(app)
      .get('/api/resources/html/demo-sandbox-pack/meta')
      .set('Cookie', authCookies(TOKENS.STUDENT));
    expect(studentMeta.status).toBe(200);

    // DRAFT package hidden from non-admins even when authenticated as student
    state.htmlMaterials.get(IDS.HTML_ID)!.accessLevel = 'PUBLIC';
    state.htmlMaterials.get(IDS.HTML_ID)!.status = 'DRAFT';
    const draftGuest = await request(app).get('/api/resources/html/demo-sandbox-pack/index.html');
    expect(draftGuest.status).toBe(404);

    // Admin with ?preview=1 can preview DRAFT safely in sandbox
    const adminPreview = await request(app)
      .get('/api/resources/html/demo-sandbox-pack/index.html?preview=1')
      .set('Cookie', authCookies(TOKENS.ADMIN));
    expect(adminPreview.status).toBe(200);
  });

  it('persists GameConfigSettings via PostgreSQL API and returns real APM telemetry in system health', async () => {
    const csrf = 'csrf-ctk-admin-01';

    const updateRes = await request(app)
      .patch('/api/admin/game-configs/quiz-rush')
      .set('Cookie', authCookies(TOKENS.ADMIN, csrf))
      .set('x-csrf-token', csrf)
      .send({ timeLimitSeconds: 25, scoreMultiplier: 2.0 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.config.timeLimitSeconds).toBe(25);
    expect(updateRes.body.data.config.scoreMultiplier).toBe(2.0);

    const publicRes = await request(app).get('/api/announcements/game-configs');
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.configs['quiz-rush'].timeLimitSeconds).toBe(25);

    const healthRes = await request(app)
      .get('/api/admin/system/health')
      .set('Cookie', authCookies(TOKENS.OPS, csrf));
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.apm).toBeDefined();
    expect(typeof healthRes.body.data.apm.recentRequests).toBe('number');
  });

  it('restores a missing default game config even when the row count is already at the expected total', async () => {
    state.gameConfigs.delete('puzzle');
    state.gameConfigs.set('legacy-extra', {
      id: 'gc-legacy-extra',
      gameType: 'legacy-extra',
      gameName: 'Legacy entry',
      isEnabled: true,
      timeLimitSeconds: 0,
      tolerancePercentage: 0,
      scoreMultiplier: 1,
      levelCount: 1,
      questionCount: 1,
      paramsJson: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app).get('/api/announcements/game-configs');

    expect(res.status).toBe(200);
    expect(state.gameConfigs.has('puzzle')).toBe(true);
    expect(res.body.data.configs.puzzle).toBeDefined();
  });
});
