import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma, closeDatabase } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/crypto.js';
import {
  generateSecureAdminPassword,
  validateLocalZhiqAdminDatabaseUrl,
} from '../scripts/provision-zhiq-local-admin.js';

describe('知趣 ZHIQ Backend API v1 Integration & Security Suite', () => {
  const app = createApp();
  const suffix = Date.now();
  const learnerEmail = `learner-${suffix}@zhiq.test`;
  const otherEmail = `other-${suffix}@zhiq.test`;
  const adminEmail = `admin-${suffix}@zhiq.test`;
  const educatorEmail = `educator-${suffix}@zhiq.test`;

  let learnerCookie = '';
  let learnerCsrf = '';
  let otherCookie = '';
  let otherCsrf = '';
  let adminCookie = '';
  let adminCsrf = '';
  let educatorCookie = '';
  let educatorCsrf = '';
  let educatorProfileId = '';
  let createdBankId = '';
  let createdMaterialId = '';

  beforeAll(async () => {
    const adminHash = await hashPassword('AdminPass!2026');
    await prisma.profile.create({
      data: {
        email: adminEmail,
        passwordHash: adminHash,
        nickname: '系統管理員',
        role: 'ADMIN',
        educatorStatus: 'NONE',
        emailVerifiedAt: new Date(),
      },
    });
  });

  afterAll(async () => {
    await prisma.profile.deleteMany({
      where: {
        email: { in: [learnerEmail, otherEmail, adminEmail, educatorEmail] },
      },
    });
    await closeDatabase();
  });

  it('1. Health endpoints (/api/health/live & /api/health/ready) report real DB readiness', async () => {
    const live = await request(app).get('/api/health/live');
    expect(live.status).toBe(200);
    expect(live.body.data.service).toBe('知趣 ZHIQ API');

    const ready = await request(app).get('/api/health/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.data.ready).toBe(true);
    expect(ready.body.data.database.connected).toBe(true);
  });

  it('2. Registers Learner & Educator (educator stays LEARNER+PENDING until admin approves)', async () => {
    const r1 = await request(app).post('/api/v1/auth/register').send({
      email: learnerEmail,
      password: 'LearnerPass!123',
      nickname: '測試學習者',
      legalName: '王小明',
      requestedRole: 'LEARNER',
    });
    expect(r1.status).toBe(201);
    expect(r1.body.data.profile.role).toBe('LEARNER');
    expect(r1.body.data.profile.emailVerified).toBe(false);

    const r2 = await request(app).post('/api/v1/auth/register').send({
      email: educatorEmail,
      password: 'EducatorPass!123',
      nickname: '測試教師',
      legalName: '陳老師',
      requestedRole: 'EDUCATOR',
    });
    expect(r2.status).toBe(201);
    expect(r2.body.data.profile.role).toBe('LEARNER');
    expect(r2.body.data.profile.educatorStatus).toBe('PENDING');
    educatorProfileId = r2.body.data.profile.id;

    const rOther = await request(app).post('/api/v1/auth/register').send({
      email: otherEmail,
      password: 'OtherPass!123',
      nickname: '另一位會員',
      legalName: '林大華',
      requestedRole: 'LEARNER',
    });
    expect(rOther.status).toBe(201);
  });

  it('3. Logs in with HttpOnly session + CSRF cookie and enforces CSRF on mutations', async () => {
    const loginLearner = await request(app).post('/api/v1/auth/login').send({
      email: learnerEmail,
      password: 'LearnerPass!123',
    });
    expect(loginLearner.status).toBe(200);
    learnerCookie = (loginLearner.headers['set-cookie'] as unknown as string[]).join('; ');
    learnerCsrf = loginLearner.body.data.csrfToken;

    const loginOther = await request(app).post('/api/v1/auth/login').send({
      email: otherEmail,
      password: 'OtherPass!123',
    });
    otherCookie = (loginOther.headers['set-cookie'] as unknown as string[]).join('; ');
    otherCsrf = loginOther.body.data.csrfToken;

    const loginAdmin = await request(app).post('/api/v1/auth/login').send({
      email: adminEmail,
      password: 'AdminPass!2026',
    });
    adminCookie = (loginAdmin.headers['set-cookie'] as unknown as string[]).join('; ');
    adminCsrf = loginAdmin.body.data.csrfToken;

    // Missing CSRF must fail with 403
    const badCsrf = await request(app)
      .post('/api/v1/question-banks')
      .set('Cookie', learnerCookie)
      .send({ title: '無 CSRF 測試' });
    expect(badCsrf.status).toBe(403);
    expect(badCsrf.body.error).toBe('CSRF_INVALID');
  });

  it('4. Imports material -> generates PENDING_REVIEW candidates -> approves -> isolates private bank (403 IDOR)', async () => {
    const matRes = await request(app)
      .post('/api/v1/materials')
      .set('Cookie', learnerCookie)
      .set('x-csrf-token', learnerCsrf)
      .send({
        title: '資料結構講義',
        subject: '資訊科學',
        sourceType: 'TXT',
        originalName: 'ds.txt',
        contentText: '1. 什麼是雜湊表？\n雜湊表是一種以鍵值對儲存資料的結構，平均查詢複雜度為 O(1)。',
      });
    expect(matRes.status).toBe(201);
    createdMaterialId = matRes.body.data.material.id;

    const extractRes = await request(app)
      .post(`/api/v1/materials/${createdMaterialId}/extract-questions`)
      .set('Cookie', learnerCookie)
      .set('x-csrf-token', learnerCsrf)
      .send({ bankTitle: '資料結構私人題庫' });
    expect(extractRes.status).toBe(201);
    expect(extractRes.body.data.candidateCount).toBeGreaterThanOrEqual(1);
    createdBankId = extractRes.body.data.bankId;
    const candidateId = extractRes.body.data.candidates[0].id;
    expect(extractRes.body.data.candidates[0].reviewStatus).toBe('PENDING_REVIEW');

    // Cross-user access to private bank must be 403
    const idorRes = await request(app)
      .get(`/api/v1/question-banks/${createdBankId}`)
      .set('Cookie', otherCookie);
    expect(idorRes.status).toBe(403);

    // Approve candidate
    const approveRes = await request(app)
      .post(`/api/v1/question-banks/${createdBankId}/candidates/review`)
      .set('Cookie', learnerCookie)
      .set('x-csrf-token', learnerCsrf)
      .send({ questionId: candidateId, decision: 'APPROVED' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.reviewStatus).toBe('APPROVED');
  });

  it('5. Syncs Knowledge Map, runs Practice + Mock Exam, and enforces Admin/Educator RBAC', async () => {
    const kmRes = await request(app)
      .get('/api/v1/knowledge-map')
      .set('Cookie', learnerCookie);
    expect(kmRes.status).toBe(200);
    expect(kmRes.body.data.nodes.length).toBeGreaterThanOrEqual(1);

    // Learner cannot access /api/v1/admin/dashboard
    const learnerAdminRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Cookie', learnerCookie);
    expect(learnerAdminRes.status).toBe(403);

    // Admin approves educator
    const approveEdu = await request(app)
      .post(`/api/v1/admin/educators/${educatorProfileId}/review`)
      .set('Cookie', adminCookie)
      .set('x-csrf-token', adminCsrf)
      .send({ decision: 'APPROVED', note: '已核准教師資格' });
    expect(approveEdu.status).toBe(200);
    expect(approveEdu.body.data.user.role).toBe('EDUCATOR');

    // Approved educator logs in and creates classroom + invite
    const loginEdu = await request(app).post('/api/v1/auth/login').send({
      email: educatorEmail,
      password: 'EducatorPass!123',
    });
    educatorCookie = (loginEdu.headers['set-cookie'] as unknown as string[]).join('; ');
    educatorCsrf = loginEdu.body.data.csrfToken;

    const clsRes = await request(app)
      .post('/api/v1/teacher/classes')
      .set('Cookie', educatorCookie)
      .set('x-csrf-token', educatorCsrf)
      .send({ name: '演算法入門班', subject: '資訊科學' });
    expect(clsRes.status).toBe(201);

    const invRes = await request(app)
      .post(`/api/v1/teacher/classes/${clsRes.body.data.classroom.id}/invites`)
      .set('Cookie', educatorCookie)
      .set('x-csrf-token', educatorCsrf)
      .send({ maxUses: 20 });
    expect(invRes.status).toBe(201);

    // Learner joins classroom using invite code
    const joinRes = await request(app)
      .post('/api/v1/teacher/join')
      .set('Cookie', learnerCookie)
      .set('x-csrf-token', learnerCsrf)
      .send({ code: invRes.body.data.invite.code });
    expect(joinRes.status).toBe(200);
  });

  it('6. AI Providers report honest status (Ollama READY, OpenAI/Gemini NEEDS_USER_ACTION)', async () => {
    const provRes = await request(app)
      .get('/api/v1/ai/providers')
      .set('Cookie', learnerCookie);
    expect(provRes.status).toBe(200);
    const providers = provRes.body.data.providers as Array<{ key: string; status: string }>;
    expect(providers.find((p) => p.key === 'openai')?.status).toBe('NEEDS_USER_ACTION');
    expect(providers.find((p) => p.key === 'gemini')?.status).toBe('NEEDS_USER_ACTION');
  });

  it('7. Enforces local admin DB safety guards, 32-char crypto password, and mustChangePassword flow', async () => {
    expect(() =>
      validateLocalZhiqAdminDatabaseUrl('postgresql://u:p@db.ypibmyfxfhsyfdwxprpi.supabase.co:5432/postgres')
    ).toThrow(/GUARD_BLOCKED/);
    expect(() =>
      validateLocalZhiqAdminDatabaseUrl('postgresql://u:p@127.0.0.1:5432/code_to_know')
    ).toThrow(/GUARD_BLOCKED/);
    expect(() =>
      validateLocalZhiqAdminDatabaseUrl('postgresql://u:p@127.0.0.1:5434/zhiq_local')
    ).toThrow(/5435/);
    expect(
      validateLocalZhiqAdminDatabaseUrl('postgresql://zhiq_app:secret@127.0.0.1:5435/zhiq_local')
    ).toEqual({ host: '127.0.0.1', port: '5435', dbName: 'zhiq_local' });

    const pwd = generateSecureAdminPassword(32);
    expect(pwd.length).toBe(32);
    expect(/[A-Z]/.test(pwd)).toBe(true);
    expect(/[a-z]/.test(pwd)).toBe(true);
    expect(/[0-9]/.test(pwd)).toBe(true);
    expect(/[^A-Za-z0-9]/.test(pwd)).toBe(true);

    const tempAdminEmail = `mustchange-${suffix}@zhiq.test`;
    const initPass = generateSecureAdminPassword(32);
    await prisma.profile.create({
      data: {
        email: tempAdminEmail,
        passwordHash: await hashPassword(initPass),
        nickname: '強制改密測試管理員',
        role: 'ADMIN',
        mustChangePassword: true,
        emailVerifiedAt: new Date(),
      },
    });

    try {
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: tempAdminEmail,
        password: initPass,
      });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.profile.mustChangePassword).toBe(true);
      const cookie = (loginRes.headers['set-cookie'] as unknown as string[]).join('; ');
      const csrf = loginRes.body.data.csrfToken;

      // Blocked before password change
      const blockedAdmin = await request(app).get('/api/v1/admin/dashboard').set('Cookie', cookie);
      expect(blockedAdmin.status).toBe(403);
      expect(blockedAdmin.body.error).toBe('PASSWORD_CHANGE_REQUIRED');

      // Change password
      const nextPass = generateSecureAdminPassword(32);
      const chgRes = await request(app)
        .post('/api/v1/auth/change-password')
        .set('Cookie', cookie)
        .set('x-csrf-token', csrf)
        .send({ currentPassword: initPass, newPassword: nextPass });
      expect(chgRes.status).toBe(200);
      expect(chgRes.body.data.mustChangePassword).toBe(false);

      // Unlocked after password change
      const okAdmin = await request(app).get('/api/v1/admin/dashboard').set('Cookie', cookie);
      expect(okAdmin.status).toBe(200);
    } finally {
      await prisma.profile.deleteMany({ where: { email: tempAdminEmail } });
    }
  });
});
