import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

const { prismaMock } = vi.hoisted(() => {
  const mock: any = {
    session: { findUnique: vi.fn() },
    subject: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    question: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    questionOption: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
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

import { app } from '../src/app.js';
import { hashToken } from '../src/utils/tokens.js';

const ADMIN_TOKEN = 'admin-question-bank-token';
const STUDENT_TOKEN = 'student-question-bank-token';
const TEACHER_TOKEN = 'teacher-question-bank-token';
const VALID_Q_ID = '550e8400-e29b-41d4-a716-446655440099';

function mockSessionFor(token: string, userId: string, roleName: 'ADMIN' | 'TEACHER' | 'STUDENT') {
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

describe('Admin Question Bank Management API (/api/admin/questions)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(async (fn: any) => fn(prismaMock));
    prismaMock.auditLog.create.mockResolvedValue({ id: 'audit-q-1' });
  });

  it('rejects unauthenticated GET /api/admin/questions with 401', async () => {
    const res = await request(app).get('/api/admin/questions');
    expect(res.status).toBe(401);
  });

  it('rejects STUDENT and TEACHER roles with 403 FORBIDDEN', async () => {
    mockSessionFor(STUDENT_TOKEN, 'stu-1', 'STUDENT');
    const resStudent = await request(app)
      .get('/api/admin/questions')
      .set('Cookie', [`code_to_know_session=${STUDENT_TOKEN}`]);
    expect(resStudent.status).toBe(403);

    mockSessionFor(TEACHER_TOKEN, 'tch-1', 'TEACHER');
    const resTeacher = await request(app)
      .post('/api/admin/questions')
      .set('Cookie', [`code_to_know_session=${TEACHER_TOKEN}`])
      .set('x-skip-csrf', 'true')
      .send({
        subjectCode: '17300-01',
        questionText: '教師不應有權限直接修改平台全站題庫？',
        correctAnswer: 'A',
        explanation: '僅限 ADMIN。',
        options: [
          { key: 'A', text: '是' },
          { key: 'B', text: '否' },
        ],
      });
    expect(resTeacher.status).toBe(403);
  });

  it('GET /api/admin/questions lists paginated questions and subjects for ADMIN', async () => {
    mockSessionFor(ADMIN_TOKEN, 'adm-1', 'ADMIN');
    prismaMock.question.findMany.mockResolvedValue([
      {
        id: VALID_Q_ID,
        officialNumber: 1,
        questionText: '下列何者為 HTML5 語意化頁首標籤？',
        questionType: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        correctAnswer: 'A',
        explanation: '<header> 用於定義文件或區塊頁首。',
        sourceName: '勞動部技能檢定中心 173003A17',
        sourceVersion: '113/114年版',
        status: 'ACTIVE',
        subject: { id: 'sub-1', code: '17300-01', title: '作業準備', certification: { code: '17300', name: '網頁設計丙級' } },
        options: [
          { id: 'opt-a', key: 'A', text: '<header>', displayOrder: 1 },
          { id: 'opt-b', key: 'B', text: '<top>', displayOrder: 2 },
        ],
      },
    ]);
    prismaMock.question.count.mockResolvedValue(605);
    prismaMock.subject.findMany.mockResolvedValue([
      { id: 'sub-1', code: '17300-01', title: '作業準備', _count: { questions: 215 } },
    ]);

    const res = await request(app)
      .get('/api/admin/questions?subjectCode=17300-01&status=ACTIVE&page=1&limit=20')
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`]);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.questions).toHaveLength(1);
    expect(res.body.data.pagination.total).toBe(605);
    expect(res.body.data.subjects[0].code).toBe('17300-01');
  });

  it('POST /api/admin/questions creates question + options and writes AuditLog', async () => {
    mockSessionFor(ADMIN_TOKEN, 'adm-1', 'ADMIN');
    prismaMock.subject.findFirst.mockResolvedValue({
      id: 'sub-1',
      code: '17300-01',
      title: '作業準備',
    });
    prismaMock.question.create.mockResolvedValue({
      id: VALID_Q_ID,
      subjectId: 'sub-1',
      questionText: '在 CSS 中哪一個屬性可將區塊容器水平置中？',
      questionType: 'SINGLE_CHOICE',
      difficulty: 'EASY',
      correctAnswer: 'B',
      explanation: '固定寬度區塊搭配 margin: 0 auto 可水平置中。',
      sourceName: '管理員自訂補編題目 (admin_curated)',
      sourceVersion: 'admin_curated',
      status: 'ACTIVE',
      subject: { id: 'sub-1', code: '17300-01', title: '作業準備' },
      options: [
        { id: 'o1', key: 'A', text: 'text-align: center', displayOrder: 1 },
        { id: 'o2', key: 'B', text: 'margin: 0 auto', displayOrder: 2 },
      ],
    });

    const res = await request(app)
      .post('/api/admin/questions')
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`])
      .set('x-skip-csrf', 'true')
      .send({
        subjectCode: '17300-01',
        questionText: '在 CSS 中哪一個屬性可將區塊容器水平置中？',
        questionType: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        correctAnswer: 'B',
        explanation: '固定寬度區塊搭配 margin: 0 auto 可水平置中。',
        options: [
          { key: 'A', text: 'text-align: center' },
          { key: 'B', text: 'margin: 0 auto' },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.question.id).toBe(VALID_Q_ID);
    expect(prismaMock.auditLog.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.auditLog.create.mock.calls[0][0].data.action).toBe('ADMIN_QUESTION_CREATED');
  });

  it('POST /api/admin/questions rejects mismatched correctAnswer key with 400', async () => {
    mockSessionFor(ADMIN_TOKEN, 'adm-1', 'ADMIN');

    const res = await request(app)
      .post('/api/admin/questions')
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`])
      .set('x-skip-csrf', 'true')
      .send({
        subjectCode: '17300-01',
        questionText: '測試選項與正解不一致之驗證邏輯',
        questionType: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        correctAnswer: 'D',
        explanation: '正解 D 未出現在選項陣列中。',
        options: [
          { key: 'A', text: '選項 A' },
          { key: 'B', text: '選項 B' },
        ],
      });

    expect(res.status).toBe(400);
    expect(prismaMock.question.create).not.toHaveBeenCalled();
  });

  it('PATCH /api/admin/questions/:id updates explanation/status and DELETE soft-archives to DEPRECATED', async () => {
    mockSessionFor(ADMIN_TOKEN, 'adm-1', 'ADMIN');
    prismaMock.question.findUnique.mockResolvedValue({
      id: VALID_Q_ID,
      questionType: 'SINGLE_CHOICE',
      correctAnswer: 'A',
      status: 'ACTIVE',
      options: [
        { key: 'A', text: '選項 A' },
        { key: 'B', text: '選項 B' },
      ],
    });
    prismaMock.question.update.mockResolvedValue({
      id: VALID_Q_ID,
      status: 'DEPRECATED',
      explanation: '已勘誤並標記下架。',
      subject: { id: 'sub-1', code: '17300-01', title: '作業準備' },
      options: [],
    });

    const patchRes = await request(app)
      .patch(`/api/admin/questions/${VALID_Q_ID}`)
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`])
      .set('x-skip-csrf', 'true')
      .send({ explanation: '已勘誤並標記下架。', status: 'DEPRECATED' });

    expect(patchRes.status).toBe(200);
    expect(prismaMock.auditLog.create.mock.calls[0][0].data.action).toBe('ADMIN_QUESTION_UPDATED');

    const deleteRes = await request(app)
      .delete(`/api/admin/questions/${VALID_Q_ID}`)
      .set('Cookie', [`code_to_know_session=${ADMIN_TOKEN}`])
      .set('x-skip-csrf', 'true');

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.question.status).toBe('DEPRECATED');
    expect(prismaMock.auditLog.create.mock.calls[1][0].data.action).toBe('ADMIN_QUESTION_ARCHIVED');
  });
});
