import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const IDS = {
  TEACHER: '10000000-0000-4000-8000-000000000101',
  STUDENT: '10000000-0000-4000-8000-000000000102',
};

const TOKENS = {
  TEACHER: 'tok-final-teacher',
  STUDENT: 'tok-final-student',
};

function hashTok(raw: string) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

const state = {
  users: new Map<string, any>(),
  sessions: new Map<string, any>(),
  teacherProfiles: new Map<string, any>(),
  teacherApplications: new Map<string, any[]>(),
  gameConfigs: new Map<string, any>(),
  gamePlaySessions: [] as any[],
  auditLogs: [] as any[],
};

function seedState() {
  state.users.clear();
  state.sessions.clear();
  state.teacherProfiles.clear();
  state.teacherApplications.clear();
  state.gameConfigs.clear();
  state.gamePlaySessions.length = 0;
  state.auditLogs.length = 0;

  for (const u of [
    { id: IDS.TEACHER, email: 'teacher-final@ctk.test', displayName: 'Certified Teacher', role: 'TEACHER', tok: TOKENS.TEACHER },
    { id: IDS.STUDENT, email: 'student-final@ctk.test', displayName: 'Normal Student', role: 'STUDENT', tok: TOKENS.STUDENT },
  ]) {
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

  state.teacherApplications.set(IDS.TEACHER, [
    {
      id: 'app-teacher-1',
      userId: IDS.TEACHER,
      schoolName: '國立示範高工',
      subject: '資訊與網頁設計',
      status: 'APPROVED',
      updatedAt: new Date(),
    },
  ]);

  for (const gt of ['puzzle', 'css', 'bug-hunter', 'quiz-rush', 'web-builder']) {
    state.gameConfigs.set(gt, {
      id: `gc-${gt}`,
      gameType: gt,
      gameName: gt,
      isEnabled: gt !== 'web-builder', // test enabled and disabled check cleanly
      timeLimitSeconds: 0,
      tolerancePercentage: 0,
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
  const prismaMock: any = {
    session: {
      findUnique: vi.fn(async ({ where }: any) => {
        const s = state.sessions.get(where.tokenHash);
        if (!s) return null;
        return { ...s, user: state.users.get(s.userId) };
      }),
    },
    teacherProfile: {
      findUnique: vi.fn(async ({ where }: any) => state.teacherProfiles.get(where.userId) || null),
      upsert: vi.fn(async ({ where, create, update }: any) => {
        const existing = state.teacherProfiles.get(where.userId);
        if (existing) {
          const updated = { ...existing, ...update, updatedAt: new Date() };
          state.teacherProfiles.set(where.userId, updated);
          return updated;
        }
        const created = {
          id: `tp-${state.teacherProfiles.size + 1}`,
          ...create,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.teacherProfiles.set(where.userId, created);
        return created;
      }),
    },
    teacherApplication: {
      findFirst: vi.fn(async ({ where }: any) => {
        const apps = state.teacherApplications.get(where.userId) || [];
        return apps.find((a) => !where.status || a.status === where.status) || null;
      }),
    },
    gameConfigSetting: {
      findUnique: vi.fn(async ({ where }: any) => state.gameConfigs.get(where.gameType) || null),
      count: vi.fn(async () => state.gameConfigs.size),
      findMany: vi.fn(async () => Array.from(state.gameConfigs.values())),
    },
    gamePlaySession: {
      create: vi.fn(async ({ data }: any) => {
        const row = { id: `gps-${state.gamePlaySessions.length + 1}`, ...data, createdAt: new Date() };
        state.gamePlaySessions.push(row);
        return row;
      }),
    },
    auditLog: {
      create: vi.fn(async ({ data }: any) => {
        const row = { id: `audit-${state.auditLogs.length + 1}`, ...data, createdAt: new Date() };
        state.auditLogs.push(row);
        return row;
      }),
    },
    securityEvent: {
      create: vi.fn(async () => ({ id: 'sec-1' })),
    },
  };
  return { prisma: prismaMock };
});

import { app } from '../src/app.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME } from '../src/middleware/csrf.js';

function authCookies(tok: string, csrf = 'csrf-final-test') {
  return [`${SESSION_COOKIE_NAME}=${tok}`, `${CSRF_COOKIE_NAME}=${csrf}`];
}

describe('CTK-FINAL-COMPLETION-01: Teacher Self-Profile, Game Sessions DB Sync & 519 Common Bank Coverage', () => {
  beforeEach(() => {
    seedState();
  });

  it('allows TEACHERS to read/update own TeacherProfile cleanly and blocks STUDENTS and forged fields', async () => {
    const csrf = 'csrf-final-test';

    // Student forbidden from teacher self-profile
    const stuGet = await request(app)
      .get('/api/teachers/profile')
      .set('Cookie', authCookies(TOKENS.STUDENT, csrf));
    expect(stuGet.status).toBe(403);

    // Teacher reads initial profile (bootstrapped cleanly from approved TeacherApplication)
    const tchGet = await request(app)
      .get('/api/teachers/profile')
      .set('Cookie', authCookies(TOKENS.TEACHER, csrf));
    expect(tchGet.status).toBe(200);
    expect(tchGet.body.data.profile.schoolName).toBe('國立示範高工');

    // Forged isVerified/userId rejected
    const forged = await request(app)
      .patch('/api/teachers/profile')
      .set('Cookie', authCookies(TOKENS.TEACHER, csrf))
      .set('x-csrf-token', csrf)
      .send({ schoolName: '高職', department: '資科', isVerified: true });
    expect(forged.status).toBe(403);

    // Teacher legitimately updates own schoolName, department, title
    const updated = await request(app)
      .patch('/api/teachers/profile')
      .set('Cookie', authCookies(TOKENS.TEACHER, csrf))
      .set('x-csrf-token', csrf)
      .send({ schoolName: '市立新北工業職業學校', department: '資料處理與網頁設計科', title: '專任科主任' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.profile.schoolName).toBe('市立新北工業職業學校');
    expect(updated.body.data.profile.title).toBe('專任科主任');
    expect(state.auditLogs.some((a) => a.action === 'TEACHER_PROFILE_SELF_UPDATED')).toBe(true);
  });

  it('persists GamePlaySession telemetry for guests and authenticated students while enforcing enabled status & validation', async () => {
    const csrf = 'csrf-final-test';

    // Guest session recorded cleanly with userId: null (note CSRF header still verified by middleware)
    const guestRes = await request(app)
      .post('/api/announcements/game-configs/sessions')
      .set('Cookie', [`${CSRF_COOKIE_NAME}=${csrf}`])
      .set('x-csrf-token', csrf)
      .send({ gameType: 'puzzle', level: 2, score: 120, accuracyPct: 100, durationSeconds: 45, completed: true });
    expect(guestRes.status).toBe(201);
    expect(guestRes.body.data.session.gameType).toBe('puzzle');
    expect(guestRes.body.data.session.userId).toBeNull();

    // Authenticated student binds req.user.id cleanly
    const authRes = await request(app)
      .post('/api/announcements/game-configs/sessions')
      .set('Cookie', authCookies(TOKENS.STUDENT, csrf))
      .set('x-csrf-token', csrf)
      .send({ gameType: 'quiz-rush', level: 1, score: 850, accuracyPct: 80, durationSeconds: 60 });
    expect(authRes.status).toBe(201);
    expect(authRes.body.data.session.userId).toBe(IDS.STUDENT);

    // Disabled game rejected
    const disabledRes = await request(app)
      .post('/api/announcements/game-configs/sessions')
      .set('Cookie', authCookies(TOKENS.STUDENT, csrf))
      .set('x-csrf-token', csrf)
      .send({ gameType: 'web-builder', level: 1, score: 100 });
    expect(disabledRes.status).toBe(400);
    expect(disabledRes.body.error.code).toBe('GAME_DISABLED');

    // Forged userId blocked 403
    const forgedRes = await request(app)
      .post('/api/announcements/game-configs/sessions')
      .set('Cookie', authCookies(TOKENS.STUDENT, csrf))
      .set('x-csrf-token', csrf)
      .send({ gameType: 'css', level: 1, score: 100, userId: IDS.TEACHER });
    expect(forgedRes.status).toBe(403);
  });

  it('verifies 519 common/shared theory questions match curated commonTheoryExplanations 1-to-1 with 8 NEEDS_REVIEW visual flags', () => {
    const root = path.resolve(__dirname, '../..');
    const bank = JSON.parse(
      fs.readFileSync(path.join(root, 'frontend/src/data/commonTheoryQuestionBank.json'), 'utf8')
    );
    const exps = JSON.parse(
      fs.readFileSync(path.join(root, 'frontend/src/data/commonTheoryExplanations.json'), 'utf8')
    );

    expect(bank.questions.length).toBe(519);
    expect(exps.totalQuestions).toBe(519);
    expect(exps.items.length).toBe(519);
    expect(exps.needsReviewCount).toBe(8);

    const expById = new Map<string, any>(exps.items.map((x: any) => [x.questionId, x]));
    for (const q of bank.questions) {
      const exp = expById.get(q.id);
      expect(exp).toBeDefined();
      expect(typeof exp.examPoint).toBe('string');
      expect(exp.examPoint.length).toBeGreaterThan(15);
      expect(typeof exp.correctAnalysis).toBe('string');
      expect(exp.correctAnalysis.length).toBeGreaterThan(30);
      expect(Array.isArray(exp.distractorAnalysis)).toBe(true);
      expect(exp.distractorAnalysis.length).toBe(3);
      for (const d of exp.distractorAnalysis) {
        expect(d.key).not.toBe(q.correctAnswer);
        expect(typeof d.reason).toBe('string');
        expect(d.reason.length).toBeGreaterThan(15);
      }
    }
  });
});
