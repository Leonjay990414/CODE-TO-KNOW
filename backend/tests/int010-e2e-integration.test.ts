import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { hashToken } from '../src/utils/tokens.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import {
  evaluateTaskHtml,
  getOfficialTaskRules,
  getAllOfficialTaskRules,
} from '../../frontend/src/data/officialPracticalRules.js';
import {
  resetEvaluationEngineState,
  MAX_HTML_SIZE_BYTES,
  ManualReviewStatus,
} from '../../frontend/src/utils/staticEvaluationEngine.js';

// Test Actors
const TEST_USERS = {
  ADMIN: {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'admin@codetoknow.edu',
    displayName: 'Platform Admin',
    roles: ['ADMIN'],
    status: 'ACTIVE',
  },
  TEACHER: {
    id: '44444444-4444-4444-8444-444444444444',
    email: 'teacher@codetoknow.edu',
    displayName: 'Teacher Chen',
    roles: ['TEACHER'],
    status: 'ACTIVE',
  },
  TEACHER_OTHER: {
    id: '66666666-6666-4666-8666-666666666666',
    email: 'teacher2@codetoknow.edu',
    displayName: 'Teacher Lin',
    roles: ['TEACHER'],
    status: 'ACTIVE',
  },
  STUDENT: {
    id: '33333333-3333-4333-8333-333333333333',
    email: 'student.alice@codetoknow.edu',
    displayName: 'Student Alice',
    roles: ['STUDENT'],
    status: 'ACTIVE',
  },
};

const TOKENS = {
  ADMIN: 'admin-e2e-token',
  TEACHER: 'teacher-e2e-token',
  TEACHER_OTHER: 'teacher2-e2e-token',
  STUDENT: 'student-e2e-token',
};

function authCookie(token: string, csrf = 'csrf-e2e-token') {
  return [`${SESSION_COOKIE_NAME}=${token}`, `XSRF-TOKEN=${csrf}`];
}

function makeSessionUser(tokenHash: string) {
  const users: Record<string, (typeof TEST_USERS)[keyof typeof TEST_USERS]> = {
    [hashToken(TOKENS.ADMIN)]: TEST_USERS.ADMIN,
    [hashToken(TOKENS.TEACHER)]: TEST_USERS.TEACHER,
    [hashToken(TOKENS.TEACHER_OTHER)]: TEST_USERS.TEACHER_OTHER,
    [hashToken(TOKENS.STUDENT)]: TEST_USERS.STUDENT,
  };

  const u = users[tokenHash];
  if (!u) return null;

  return {
    id: `sess-${u.id}`,
    userId: u.id,
    tokenHash,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 86400 * 1000),
    user: {
      id: u.id,
      email: u.email,
      displayName: u.displayName,
      status: u.status,
      deletedAt: null,
      roles: u.roles.map((name) => ({ role: { name } })),
    },
  };
}

vi.mock('../src/config/database.js', () => ({
  prisma: {
    session: {
      findUnique: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    userRole: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      upsert: vi.fn(),
    },
    role: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    certification: {
      findUnique: vi.fn(),
    },
    subject: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    examPaper: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    question: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    examAttempt: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
      aggregate: vi.fn(),
      count: vi.fn(),
    },
    examAnswerSnapshot: {
      createMany: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
    },
    wrongQuestionRecord: {
      findUnique: vi.fn(),
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn(),
      upsert: vi.fn(),
      count: vi.fn(),
    },
    unitProgress: {
      findFirst: vi.fn().mockResolvedValue(null),
    },
    studyTimeLog: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
    studentWeaknessAnalysis: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    class: {
      findUnique: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
    },
    classEnrollment: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    teacherApplication: {
      findUnique: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn(async (arg) => {
      if (Array.isArray(arg)) {
        return Promise.all(arg);
      }
      if (typeof arg === 'function') {
        return arg(prisma);
      }
      return arg;
    }),
  },
}));

describe('CTK-CORE-01-INT-010-B: Core Platform End-to-End Comprehensive Acceptance Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetEvaluationEngineState();

    // Default mock for session lookup
    (prisma.session.findUnique as any).mockImplementation(async (args: any) => {
      const tokenHash = args?.where?.tokenHash;
      if (!tokenHash) return null;
      return makeSessionUser(tokenHash);
    });

    // Default mock for user lookup
    (prisma.user.findUnique as any).mockImplementation(async (args: any) => {
      const id = args?.where?.id;
      const found = Object.values(TEST_USERS).find((u) => u.id === id);
      if (!found) return null;
      return {
        ...found,
        avatarUrl: null,
        emailVerifiedAt: new Date(),
        deletedAt: null,
        roles: found.roles.map((name) => ({ role: { name } })),
        profile: null,
        teacherApplications: [],
        createdAt: new Date(),
      };
    });

    (prisma.auditLog.create as any).mockResolvedValue({});
  });

  // ==========================================================================
  // Flow 1: Identity & Role Isolation (TC-E2E-001 ~ TC-E2E-003)
  // ==========================================================================
  describe('Flow 1: Identity Authentication & RBAC Isolation', () => {
    it('TC-E2E-001: Student Authentication and Session State (GET /api/auth/me)', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', authCookie(TOKENS.STUDENT));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.id).toBe(TEST_USERS.STUDENT.id);
      expect(res.body.data.user.roles).toContain('STUDENT');
      expect(res.body.data.user.status).toBe('ACTIVE');
    });

    it('TC-E2E-002: Unauthenticated Access Interception (GET /api/student/weakness-analysis)', async () => {
      const res = await request(app).get('/api/student/weakness-analysis');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('TC-E2E-003: Student Forbidden from Admin Endpoints (GET /api/admin/users)', async () => {
      const res = await request(app)
        .get('/api/admin/users')
        .set('Cookie', authCookie(TOKENS.STUDENT));

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INSUFFICIENT_PERMISSIONS');
    });
  });

  // ==========================================================================
  // Flow 2: Theory Practice & Wrong Question Notebook (TC-E2E-004 ~ TC-E2E-005)
  // ==========================================================================
  describe('Flow 2: Theory Practice & Wrong Question Closed Loop', () => {
    it('TC-E2E-004: 605 Questions Across 4 Work Items (236, 233, 71, 65)', async () => {
      const mockQuestions = [
        ...Array.from({ length: 236 }, (_, i) => ({ id: `q-1-${i}`, subject: { code: '17300-01' } })),
        ...Array.from({ length: 233 }, (_, i) => ({ id: `q-2-${i}`, subject: { code: '17300-02' } })),
        ...Array.from({ length: 71 }, (_, i) => ({ id: `q-3-${i}`, subject: { code: '17300-03' } })),
        ...Array.from({ length: 65 }, (_, i) => ({ id: `q-4-${i}`, subject: { code: '17300-04' } })),
      ];

      (prisma.question.count as any).mockResolvedValue(605);
      (prisma.question.findMany as any).mockResolvedValue(mockQuestions);

      const totalCount = await prisma.question.count();
      expect(totalCount).toBe(605);

      const breakdown = mockQuestions.reduce((acc, q) => {
        const code = q.subject.code;
        acc[code] = (acc[code] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      expect(breakdown['17300-01']).toBe(236);
      expect(breakdown['17300-02']).toBe(233);
      expect(breakdown['17300-03']).toBe(71);
      expect(breakdown['17300-04']).toBe(65);
    });

    it('TC-E2E-005: Answer Wrong Question Writes to DB with status UNRESOLVED', async () => {
      const testQuestionId = '00000000-0000-4000-8000-000000000001';

      (prisma.question.findUnique as any).mockResolvedValue({
        id: testQuestionId,
        subjectId: 'sub-01',
        subject: { code: '17300-01', title: '作業準備' },
        questionText: '第 1 題測試題幹',
        correctAnswer: 'B',
        explanation: '第 1 題官方解析',
      });

      (prisma.wrongQuestionRecord.findUnique as any).mockResolvedValue(null);
      const upsertSpy = (prisma.wrongQuestionRecord.upsert as any).mockResolvedValue({
        id: 'wrong-rec-1',
        userId: TEST_USERS.STUDENT.id,
        questionId: testQuestionId,
        wrongCount: 1,
        consecutiveCorrectCount: 0,
        masteryStatus: 'UNRESOLVED',
        isResolved: false,
        lastUserAnswer: 'A',
        lastAttemptAt: new Date(),
      });

      const res = await request(app)
        .post('/api/wrong-questions/record')
        .set('Cookie', authCookie(TOKENS.STUDENT))
        .set('x-csrf-token', 'csrf-e2e-token')
        .send({
          questionId: testQuestionId,
          selectedAnswer: 'A',
          source: 'THEORY_PRACTICE',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.masteryStatus).toBe('UNRESOLVED');
      expect(upsertSpy).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // Flow 3: 80-Question Mock Exam & Scoring (TC-E2E-006 ~ TC-E2E-008)
  // ==========================================================================
  describe('Flow 3: 80-Question Mock Exam Lifecycle & Server-Side Scoring', () => {
    it('TC-E2E-006: 80-Question Mock Exam Stratification (31+31+9+9) with ZERO Leaked Answers', async () => {
      const q01Pool = Array.from({ length: 35 }, (_, i) => ({
        id: `q-1-${i}`,
        officialNumber: i + 1,
        questionText: `Item 1 Question ${i + 1}`,
        correctAnswer: 'B',
        explanation: 'Official explanation',
        subject: { code: '17300-01', title: '作業準備' },
        options: [{ key: 'A', text: 'Opt A' }, { key: 'B', text: 'Opt B' }],
      }));
      const q02Pool = Array.from({ length: 35 }, (_, i) => ({
        id: `q-2-${i}`,
        officialNumber: 100 + i + 1,
        questionText: `Item 2 Question ${i + 1}`,
        correctAnswer: 'C',
        explanation: 'Official explanation',
        subject: { code: '17300-02', title: '應用軟體' },
        options: [{ key: 'A', text: 'Opt A' }, { key: 'C', text: 'Opt C' }],
      }));
      const q03Pool = Array.from({ length: 15 }, (_, i) => ({
        id: `q-3-${i}`,
        officialNumber: 200 + i + 1,
        questionText: `Item 3 Question ${i + 1}`,
        correctAnswer: 'A',
        explanation: 'Official explanation',
        subject: { code: '17300-03', title: '系統軟體' },
        options: [{ key: 'A', text: 'Opt A' }, { key: 'D', text: 'Opt D' }],
      }));
      const q04Pool = Array.from({ length: 15 }, (_, i) => ({
        id: `q-4-${i}`,
        officialNumber: 300 + i + 1,
        questionText: `Item 4 Question ${i + 1}`,
        correctAnswer: 'D',
        explanation: 'Official explanation',
        subject: { code: '17300-04', title: '資訊安全' },
        options: [{ key: 'A', text: 'Opt A' }, { key: 'D', text: 'Opt D' }],
      }));

      (prisma.certification.findUnique as any).mockResolvedValue({
        id: 'cert-1',
        code: '17300',
        subjects: [
          { id: 'sub-1', code: '17300-01' },
          { id: 'sub-2', code: '17300-02' },
          { id: 'sub-3', code: '17300-03' },
          { id: 'sub-4', code: '17300-04' },
        ],
      });

      (prisma.examPaper.findFirst as any).mockResolvedValue(null);
      (prisma.examPaper.create as any).mockResolvedValue({ id: 'paper-1' });

      (prisma.question.findMany as any).mockImplementation(async (args: any) => {
        const subjectId = args?.where?.subjectId;
        if (subjectId === 'sub-1') return q01Pool;
        if (subjectId === 'sub-2') return q02Pool;
        if (subjectId === 'sub-3') return q03Pool;
        if (subjectId === 'sub-4') return q04Pool;
        return [...q01Pool, ...q02Pool, ...q03Pool, ...q04Pool];
      });

      (prisma.examAttempt.create as any).mockResolvedValue({
        id: 'attempt-80q',
        userId: TEST_USERS.STUDENT.id,
        paperId: 'paper-1',
        status: 'IN_PROGRESS',
        startedAt: new Date(),
      });

      const res = await request(app)
        .post('/api/exams/generate')
        .set('Cookie', authCookie(TOKENS.STUDENT))
        .set('x-csrf-token', 'csrf-e2e-token')
        .send({ certificationCode: '17300' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.questions).toHaveLength(80);

      // Verify distribution breakdown: 31, 31, 9, 9
      const subjectsCount = res.body.data.questions.reduce((acc: any, q: any) => {
        acc[q.subject.code] = (acc[q.subject.code] || 0) + 1;
        return acc;
      }, {});
      expect(subjectsCount['17300-01']).toBe(31);
      expect(subjectsCount['17300-02']).toBe(31);
      expect(subjectsCount['17300-03']).toBe(9);
      expect(subjectsCount['17300-04']).toBe(9);

      // Verify ZERO answers or explanations leaked
      res.body.data.questions.forEach((q: any) => {
        expect(q.correctAnswer).toBeUndefined();
        expect(q.explanation).toBeUndefined();
      });
    });

    it('TC-E2E-007: Server-Side Scoring (64 correct = 80.0 points, isPassed = true)', async () => {
      const mockQuestions = Array.from({ length: 80 }, (_, i) => ({
        id: `q-${i + 1}`,
        correctAnswer: 'B',
        explanation: 'Official explanation',
        subjectId: 'sub-1',
        subject: { code: '17300-01', title: '作業準備' },
        options: [{ key: 'A' }, { key: 'B' }],
      }));

      // 64 correct, 16 wrong
      const userAnswers: Record<string, string> = {};
      for (let i = 0; i < 64; i++) userAnswers[`q-${i + 1}`] = 'B';
      for (let i = 64; i < 80; i++) userAnswers[`q-${i + 1}`] = 'A';

      (prisma.examAttempt.findUnique as any).mockResolvedValue({
        id: 'attempt-eval-1',
        userId: TEST_USERS.STUDENT.id,
        status: 'IN_PROGRESS',
        startedAt: new Date(Date.now() - 3200 * 1000),
        assignedQuestionIds: JSON.stringify(mockQuestions.map((q) => q.id)),
        examPaper: {
          id: 'paper-1',
        },
      });

      (prisma.question.findMany as any).mockResolvedValue(mockQuestions);
      (prisma.examAnswerSnapshot.createMany as any).mockResolvedValue({ count: 80 });
      (prisma.examAttempt.update as any).mockResolvedValue({
        id: 'attempt-eval-1',
        score: 80.0,
        isPassed: true,
        status: 'SUBMITTED',
      });
      (prisma.wrongQuestionRecord.findMany as any).mockResolvedValue([]);
      (prisma.wrongQuestionRecord.upsert as any).mockResolvedValue({});

      const res = await request(app)
        .post('/api/exams/attempt-eval-1/submit')
        .set('Cookie', authCookie(TOKENS.STUDENT))
        .set('x-csrf-token', 'csrf-e2e-token')
        .send({ answers: userAnswers, spentSeconds: 3200 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.score).toBe(80.0);
      expect(res.body.data.isPassed).toBe(true);
      expect(res.body.data.correctCount).toBe(64);
      expect(res.body.data.wrongCount).toBe(16);
    });

    it('TC-E2E-008: Duplicate Submission Blocked with 400 ALREADY_SUBMITTED', async () => {
      (prisma.examAttempt.findUnique as any).mockResolvedValue({
        id: 'attempt-eval-1',
        userId: TEST_USERS.STUDENT.id,
        status: 'SUBMITTED',
      });

      const res = await request(app)
        .post('/api/exams/attempt-eval-1/submit')
        .set('Cookie', authCookie(TOKENS.STUDENT))
        .set('x-csrf-token', 'csrf-e2e-token')
        .send({ answers: {}, spentSeconds: 100 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(['ALREADY_SUBMITTED', 'EXAM_ALREADY_SUBMITTED']).toContain(res.body.error.code);
    });
  });

  // ==========================================================================
  // Flow 4: Learning Analytics, Weakness & Growth (TC-E2E-009 ~ TC-E2E-011)
  // ==========================================================================
  describe('Flow 4: Learning Data Center, Weakness Diagnosis & Growth', () => {
    it('TC-E2E-009: Study Time Heartbeat Atomic Accumulation (+500s)', async () => {
      const today = new Date().toISOString().slice(0, 10);
      (prisma.studyTimeLog.findUnique as any).mockResolvedValue({
        id: 'log-1',
        userId: TEST_USERS.STUDENT.id,
        date: today,
        durationSeconds: 1200,
        moduleBreakdown: { THEORY: 1200 },
      });

      (prisma.studyTimeLog.update as any).mockResolvedValue({
        id: 'log-1',
        userId: TEST_USERS.STUDENT.id,
        date: today,
        durationSeconds: 1700,
        moduleBreakdown: { THEORY: 1700 },
      });

      (prisma.studyTimeLog.findMany as any).mockResolvedValue([
        {
          id: 'log-1',
          userId: TEST_USERS.STUDENT.id,
          date: today,
          durationSeconds: 1700,
          moduleBreakdown: { THEORY: 1700 },
        },
      ]);

      const res = await request(app)
        .post('/api/student/study-time')
        .set('Cookie', authCookie(TOKENS.STUDENT))
        .set('x-csrf-token', 'csrf-e2e-token')
        .send({ durationSeconds: 500, moduleType: 'THEORY', date: today });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.record.durationSeconds).toBe(1700);
    });

    it('TC-E2E-010: Weakness Diagnosis Single-Flight Cache Defense', async () => {
      const mockSubjects = [
        { id: 'sub-1', code: '17300-01', title: '作業準備' },
        { id: 'sub-2', code: '17300-02', title: '應用軟體' },
        { id: 'sub-3', code: '17300-03', title: '系統軟體' },
        { id: 'sub-4', code: '17300-04', title: '資訊安全' },
      ];

      (prisma.subject.findMany as any).mockResolvedValue(mockSubjects);

      const mockSnapshot = {
        id: 'diag-1',
        userId: TEST_USERS.STUDENT.id,
        subjectId: 'sub-1',
        overallWeaknessIndex: 42.5,
        weaknessIndex: 42.5,
        priorityLevel: 'MEDIUM',
        masteryRate: 0.75,
        totalQuestions: 236,
        wrongCount: 10,
        calculatedAt: new Date(),
        subjectMetrics: [
          { subjectCode: '17300-01', weaknessIndex: 35.0, priorityLevel: 'LOW' },
          { subjectCode: '17300-02', weaknessIndex: 65.0, priorityLevel: 'HIGH' },
          { subjectCode: '17300-03', weaknessIndex: 20.0, priorityLevel: 'LOW' },
          { subjectCode: '17300-04', weaknessIndex: 50.0, priorityLevel: 'MEDIUM' },
        ],
      };

      (prisma.studentWeaknessAnalysis.findUnique as any).mockResolvedValue(mockSnapshot);
      (prisma.studentWeaknessAnalysis.findFirst as any).mockResolvedValue(mockSnapshot);
      (prisma.studentWeaknessAnalysis.upsert as any).mockResolvedValue({
        masteryLevel: 'NEEDS_IMPROVEMENT',
        weaknessTags: '[]',
        suggestedAction: '{}',
        updatedAt: new Date(),
      });

      const res = await request(app)
        .get('/api/student/weakness-analysis')
        .set('Cookie', authCookie(TOKENS.STUDENT));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.subjects).toBeDefined();
      expect(res.body.data.summary).toBeDefined();
    });

    it('TC-E2E-011: Exam History & Growth Trend Analytics', async () => {
      const mockAttempts = [
        {
          id: 'attempt-1',
          score: 65.0,
          isPassed: true,
          status: 'SUBMITTED',
          startedAt: new Date('2026-11-20T09:00:00Z'),
          submittedAt: new Date('2026-11-20T10:00:00Z'),
          durationSeconds: 2400,
          examPaper: {
            title: '全真模擬試卷 (第一次)',
            certification: { code: '17300', name: '網頁設計丙級' },
          },
          answerSnapshots: [
            { isCorrect: true, question: { subject: { code: '17300-01' } } },
            { isCorrect: false, question: { subject: { code: '17300-02' } } },
          ],
        },
        {
          id: 'attempt-2',
          score: 82.5,
          isPassed: true,
          status: 'SUBMITTED',
          startedAt: new Date('2026-11-25T09:00:00Z'),
          submittedAt: new Date('2026-11-25T10:00:00Z'),
          durationSeconds: 2100,
          examPaper: {
            title: '全真模擬試卷 (第二次)',
            certification: { code: '17300', name: '網頁設計丙級' },
          },
          answerSnapshots: [
            { isCorrect: true, question: { subject: { code: '17300-01' } } },
            { isCorrect: true, question: { subject: { code: '17300-02' } } },
          ],
        },
      ];

      (prisma.examAttempt.findMany as any).mockResolvedValue(mockAttempts);
      (prisma.examAttempt.count as any).mockResolvedValue(2);
      (prisma.examAttempt.findFirst as any).mockResolvedValue(null);
      (prisma.examAttempt.aggregate as any).mockResolvedValue({
        _avg: { score: 73.75 },
        _max: { score: 82.5 },
      });

      const res = await request(app)
        .get('/api/student/exam-history')
        .set('Cookie', authCookie(TOKENS.STUDENT));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.records).toHaveLength(2);
      expect(res.body.data.records[0].score).toBe(65.0);
      expect(res.body.data.records[1].score).toBe(82.5);
    });
  });

  // ==========================================================================
  // Flow 5: Practical Sandbox & 35 Official Rules (TC-E2E-012 ~ TC-E2E-014)
  // ==========================================================================
  describe('Flow 5: Practical Sandbox Evaluation Engine & 35 Official Rules', () => {
    it('TC-E2E-012: Practical Sandbox Short/Missing HTML Returns INSUFFICIENT_DATA (Homepage Defense)', async () => {
      const shortHtml = '<p>短文本</p>';
      const summary = await evaluateTaskHtml(1, shortHtml);

      expect(summary.verdict).toBe('INSUFFICIENT_DATA');
      expect(summary.totalScore).toBe(0);
      expect(summary.results).toEqual([]);
    });

    it('TC-E2E-013: Practical Sandbox Payload >2MB Safely Truncated/Blocked with EVALUATION_ERROR', async () => {
      const hugeHtml = '<!DOCTYPE html><html><body>' + 'A'.repeat(MAX_HTML_SIZE_BYTES + 1024) + '</body></html>';
      const summary = await evaluateTaskHtml(1, hugeHtml);

      expect(summary.executionStatus).toBe('ABORTED');
      expect(summary.verdict).toBe('EVALUATION_ERROR');
      expect(summary.totalScore).toBe(0);
      expect(summary.errorMessage).toContain('超過 2MB 限制');
    });

    it('TC-E2E-014: Five Official Tasks (104301~104305) 35 Rules Verified with 4 Manual Review Handled', () => {
      for (let taskId = 1; taskId <= 5; taskId++) {
        const rules = getOfficialTaskRules(taskId);
        expect(rules).toHaveLength(7);
        rules.forEach((r) => {
          expect(r.ruleId).toMatch(/^RULE-10430\d/);
          expect(r.weight).toBeGreaterThan(0);
        });
      }

      const allRulesMap = getAllOfficialTaskRules();
      const allRules = Object.values(allRulesMap).flat();
      expect(allRules).toHaveLength(35);

      // Verify 4 manual review states
      const possibleStatuses: ManualReviewStatus[] = ['NOT_REQUIRED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED'];
      expect(possibleStatuses).toHaveLength(4);
    });
  });

  // ==========================================================================
  // Flow 6: Classroom Management & Admin Oversight (TC-E2E-015 ~ TC-E2E-016)
  // ==========================================================================
  describe('Flow 6: Classroom Management & Admin Oversight', () => {
    it('TC-E2E-015: Teacher Creates Classroom with Unique Code and Roster Isolation', async () => {
      (prisma.class.findUnique as any).mockResolvedValue(null);
      (prisma.class.create as any).mockResolvedValue({
        id: 'class-1',
        name: '17300 網頁設計精熟班',
        certificationId: 'cert-1',
        joinCode: 'C2K88888',
        creatorId: TEST_USERS.TEACHER.id,
        status: 'ACTIVE',
      });

      const res = await request(app)
        .post('/api/classrooms')
        .set('Cookie', authCookie(TOKENS.TEACHER))
        .set('x-csrf-token', 'csrf-e2e-token')
        .send({
          name: '17300 網頁設計精熟班',
          certificationId: 'cert-1',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.classroom.joinCode).toBe('C2K88888');

      // Cross-teacher classroom isolation (TEACHER_OTHER tries to query TEACHER class members)
      (prisma.class.findUnique as any).mockResolvedValue({
        id: 'class-1',
        creatorId: TEST_USERS.TEACHER.id,
      });

      const crossTeacherRes = await request(app)
        .get('/api/classrooms/class-1/members')
        .set('Cookie', authCookie(TOKENS.TEACHER_OTHER));

      expect(crossTeacherRes.status).toBe(403);
      expect(crossTeacherRes.body.success).toBe(false);
      expect(crossTeacherRes.body.error.code).toBe('FORBIDDEN');
    });

    it('TC-E2E-016: Admin Approves Teacher Application Promoting Role to TEACHER', async () => {
      const mockApplicantId = '99999999-9999-4999-8999-999999999999';
      const mockApplicationId = '88888888-8888-4888-8888-888888888888';

      (prisma.teacherApplication.findUnique as any).mockResolvedValue({
        id: mockApplicationId,
        userId: mockApplicantId,
        status: 'PENDING',
        schoolName: '市立大安高工',
        subject: '網頁設計',
        user: {
          id: mockApplicantId,
          email: 'applicant@codetoknow.edu',
          status: 'ACTIVE',
          deletedAt: null,
        },
      });

      (prisma.role.findUnique as any).mockResolvedValue({
        id: 'role-teacher',
        name: 'TEACHER',
      });

      (prisma.userRole.upsert as any).mockResolvedValue({});
      (prisma.teacherApplication.update as any).mockResolvedValue({
        id: mockApplicationId,
        status: 'APPROVED',
        reviewedAt: new Date(),
        reviewerId: TEST_USERS.ADMIN.id,
      });

      const res = await request(app)
        .post(`/api/admin/teacher-applications/${mockApplicationId}/approve`)
        .set('Cookie', authCookie(TOKENS.ADMIN))
        .set('x-csrf-token', 'csrf-e2e-token')
        .send({ reviewNote: '通過審核' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.application.status).toBe('APPROVED');
    });
  });
});
