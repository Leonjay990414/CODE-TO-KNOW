import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { hashToken } from '../src/utils/tokens.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { ExamHistoryService } from '../src/modules/students/examHistory.service.js';

const TEST_USERS = {
  STUDENT_A: {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'student.alice@codetoknow.edu',
    displayName: 'Student Alice',
    roles: ['STUDENT'],
    status: 'ACTIVE',
  },
  STUDENT_B: {
    id: '22222222-2222-4222-8222-222222222222',
    email: 'student.bob@codetoknow.edu',
    displayName: 'Student Bob',
    roles: ['STUDENT'],
    status: 'ACTIVE',
  },
};

const TOKENS = {
  STUDENT_A: 'student-alice-auth-token',
  STUDENT_B: 'student-bob-auth-token',
};

function authCookie(token: string, csrf = 'csrf-test-token') {
  return [`${SESSION_COOKIE_NAME}=${token}`, `XSRF-TOKEN=${csrf}`];
}

function makeSessionUser(tokenHash: string) {
  const users: Record<string, typeof TEST_USERS.STUDENT_A> = {
    [hashToken(TOKENS.STUDENT_A)]: TEST_USERS.STUDENT_A,
    [hashToken(TOKENS.STUDENT_B)]: TEST_USERS.STUDENT_B,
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

describe('CTK-CORE-01-INT-008-B: Mock Exam History & Growth Analytics Backend Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();

    // Default mock for session authentication
    vi.spyOn(prisma.session, 'findUnique').mockImplementation(async ({ where }: any) => {
      if (where.tokenHash) {
        return makeSessionUser(where.tokenHash) as any;
      }
      return null;
    });
  });

  describe('1. Security & Authentication Boundary Verification', () => {
    it('TC-SEC-01: Rejects unauthenticated request with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/student/exam-history');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('TC-SEC-02: Enforces strict Session ID and prevents Cross-Student IDOR query', async () => {
      // Alice queries exam-history but maliciously adds userId=student_B in Query
      let queriedUserId: string | null = null;
      vi.spyOn(prisma.examAttempt, 'count').mockImplementation(async ({ where }: any) => {
        queriedUserId = where.userId;
        return 0;
      });
      vi.spyOn(prisma.examAttempt, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get(`/api/student/exam-history?userId=${TEST_USERS.STUDENT_B.id}`)
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      expect(res.status).toBe(200);
      // Confirms database query strictly bounded to Alice (req.user.id), ignoring forged query
      expect(queriedUserId).toBe(TEST_USERS.STUDENT_A.id);
    });

    it('TC-SEC-03: Rejects invalid pagination parameters with 400 Bad Request', async () => {
      const res = await request(app)
        .get('/api/student/exam-history?page=0&pageSize=100')
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('2. TC-01: Zero Exam Attempts (Empty State)', () => {
    it('returns empty records array and zero/null KPI for student without attempts', async () => {
      vi.spyOn(prisma.examAttempt, 'count').mockResolvedValue(0);
      vi.spyOn(prisma.examAttempt, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/student/exam-history')
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.records).toEqual([]);
      expect(res.body.data.pagination.totalRecords).toBe(0);
      expect(res.body.data.kpiSummary.totalAttempts).toBe(0);
      expect(res.body.data.kpiSummary.submittedAttempts).toBe(0);
      expect(res.body.data.kpiSummary.bestScore).toBeNull();
      expect(res.body.data.kpiSummary.latestScore).toBeNull();
      expect(res.body.data.kpiSummary.averageScore).toBe(0);
    });

    it('growth analytics returns NO_DATA when no completed attempts exist', async () => {
      vi.spyOn(prisma.examAttempt, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/student/exam-growth-analytics')
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.sampleCount).toBe(0);
      expect(res.body.data.hasSufficientData).toBe(false);
      expect(res.body.data.overallTrend).toBe('NO_DATA');
      expect(res.body.data.timeline).toEqual([]);
      expect(res.body.data.sectionDynamics).toEqual([]);
    });
  });

  describe('3. TC-02: Single Exam Attempt (Baseline State)', () => {
    const singleAttemptMock = {
      id: 'att-001',
      userId: TEST_USERS.STUDENT_A.id,
      examPaperId: 'paper-001',
      status: 'SUBMITTED',
      score: 75.0,
      isPassed: true,
      correctCount: 60,
      wrongCount: 20,
      durationSeconds: 2400,
      startedAt: new Date('2026-11-20T10:00:00Z'),
      submittedAt: new Date('2026-11-20T10:40:00Z'),
      examPaper: { title: '17300 網頁設計學科全真模擬試卷' },
      answerSnapshots: [
        // Section 01: 2 questions, 2 correct
        { isCorrect: true, questionOrder: 1, question: { subject: { code: '17300-01' } } },
        { isCorrect: true, questionOrder: 2, question: { subject: { code: '17300-01' } } },
        // Section 02: 2 questions, 1 correct
        { isCorrect: true, questionOrder: 3, question: { subject: { code: '17300-02' } } },
        { isCorrect: false, questionOrder: 4, question: { subject: { code: '17300-02' } } },
        // Section 03: 1 question, 1 correct
        { isCorrect: true, questionOrder: 5, question: { subject: { code: '17300-03' } } },
        // Section 04: 1 question, 0 correct
        { isCorrect: false, questionOrder: 6, question: { subject: { code: '17300-04' } } },
      ],
    };

    it('history API marks first attempt scoreDelta as null (baseline)', async () => {
      vi.spyOn(prisma.examAttempt, 'count')
        .mockResolvedValueOnce(1) // total
        .mockResolvedValueOnce(1) // submitted
        .mockResolvedValueOnce(1) // passed
        .mockResolvedValueOnce(1); // totalRecords

      vi.spyOn(prisma.examAttempt, 'findMany')
        .mockResolvedValueOnce([{ score: 75.0, durationSeconds: 2400, submittedAt: singleAttemptMock.submittedAt } as any])
        .mockResolvedValueOnce([singleAttemptMock as any]);

      vi.spyOn(prisma.examAttempt, 'findFirst').mockResolvedValue(null); // No prior attempt

      const res = await request(app)
        .get('/api/student/exam-history')
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      expect(res.status).toBe(200);
      expect(res.body.data.records.length).toBe(1);
      const rec = res.body.data.records[0];
      expect(rec.attemptId).toBe('att-001');
      expect(rec.score).toBe(75.0);
      expect(rec.scoreDelta).toBeNull(); // Baseline has no predecessor
      expect(rec.sectionBreakdown).toHaveLength(4);
      expect(rec.sectionBreakdown.find((s: any) => s.sectionCode === '01')?.accuracyRate).toBe(1);
      expect(rec.sectionBreakdown.find((s: any) => s.sectionCode === '02')?.accuracyRate).toBe(0.5);
    });

    it('growth analytics flags INSUFFICIENT_DATA and provides baseline guidance', async () => {
      vi.spyOn(prisma.examAttempt, 'findMany').mockResolvedValue([singleAttemptMock as any]);
      vi.spyOn(prisma.studentWeaknessAnalysis, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/student/exam-growth-analytics')
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      expect(res.status).toBe(200);
      expect(res.body.data.sampleCount).toBe(1);
      expect(res.body.data.hasSufficientData).toBe(false);
      expect(res.body.data.overallTrend).toBe('INSUFFICIENT_DATA');
      expect(res.body.data.timeline.length).toBe(1);
      expect(res.body.data.sectionDynamics[0].evolutionState).toBe('INSUFFICIENT_DATA');
    });
  });

  describe('4. TC-03 & TC-07: Multiple Attempts, Score Delta & Evolution States', () => {
    const attempt1 = {
      id: 'att-001',
      userId: TEST_USERS.STUDENT_A.id,
      status: 'SUBMITTED',
      score: 60.0,
      isPassed: true,
      correctCount: 48,
      wrongCount: 32,
      durationSeconds: 2800,
      startedAt: new Date('2026-11-20T10:00:00Z'),
      submittedAt: new Date('2026-11-20T10:46:40Z'),
      examPaper: { title: '17300 網頁設計試卷' },
      answerSnapshots: [
        // 01: 50%
        { isCorrect: true, questionOrder: 1, question: { subject: { code: '17300-01' } } },
        { isCorrect: false, questionOrder: 2, question: { subject: { code: '17300-01' } } },
        // 02: 80%
        { isCorrect: true, questionOrder: 3, question: { subject: { code: '17300-02' } } },
        // 03: 50%
        { isCorrect: true, questionOrder: 4, question: { subject: { code: '17300-03' } } },
        { isCorrect: false, questionOrder: 5, question: { subject: { code: '17300-03' } } },
        // 04: 80%
        { isCorrect: true, questionOrder: 6, question: { subject: { code: '17300-04' } } },
      ],
    };

    const attempt2 = {
      id: 'att-002',
      userId: TEST_USERS.STUDENT_A.id,
      status: 'SUBMITTED',
      score: 75.0,
      isPassed: true,
      correctCount: 60,
      wrongCount: 20,
      durationSeconds: 2500,
      startedAt: new Date('2026-11-23T10:00:00Z'),
      submittedAt: new Date('2026-11-23T10:41:40Z'),
      examPaper: { title: '17300 網頁設計試卷' },
      answerSnapshots: [
        // 01: 100% (+50% -> IMPROVED)
        { isCorrect: true, questionOrder: 1, question: { subject: { code: '17300-01' } } },
        { isCorrect: true, questionOrder: 2, question: { subject: { code: '17300-01' } } },
        // 02: 80% (0% delta -> STEADY)
        { isCorrect: true, questionOrder: 3, question: { subject: { code: '17300-02' } } },
        // 03: 0% (-50% -> REGRESSED)
        { isCorrect: false, questionOrder: 4, question: { subject: { code: '17300-03' } } },
        { isCorrect: false, questionOrder: 5, question: { subject: { code: '17300-03' } } },
        // 04: 100% (High performance -> IMPROVED)
        { isCorrect: true, questionOrder: 6, question: { subject: { code: '17300-04' } } },
      ],
    };

    it('calculates scoreDelta accurately between sequential attempts', async () => {
      vi.spyOn(prisma.examAttempt, 'count')
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(2);

      vi.spyOn(prisma.examAttempt, 'findMany')
        .mockResolvedValueOnce([
          { score: 75.0, durationSeconds: 2500, submittedAt: attempt2.submittedAt },
          { score: 60.0, durationSeconds: 2800, submittedAt: attempt1.submittedAt },
        ] as any)
        .mockResolvedValueOnce([attempt2 as any, attempt1 as any]);

      // When checking predecessor for attempt2, returns attempt1
      vi.spyOn(prisma.examAttempt, 'findFirst')
        .mockResolvedValueOnce({ score: 60.0 } as any) // for attempt2 -> delta = 75 - 60 = +15
        .mockResolvedValueOnce(null); // for attempt1 -> delta = null

      const res = await request(app)
        .get('/api/student/exam-history')
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      expect(res.status).toBe(200);
      expect(res.body.data.records[0].scoreDelta).toBe(15.0);
      expect(res.body.data.records[1].scoreDelta).toBeNull();
      expect(res.body.data.kpiSummary.bestScore).toBe(75.0);
      expect(res.body.data.kpiSummary.averageScore).toBe(67.5);
    });

    it('growth analytics evaluates UPWARD trend and accurate 3-state section dynamics', async () => {
      vi.spyOn(prisma.examAttempt, 'findMany').mockResolvedValue([attempt1 as any, attempt2 as any]);
      vi.spyOn(prisma.studentWeaknessAnalysis, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/student/exam-growth-analytics')
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      expect(res.status).toBe(200);
      expect(res.body.data.hasSufficientData).toBe(true);
      expect(res.body.data.sampleCount).toBe(2);
      expect(res.body.data.overallTrend).toBe('UPWARD');
      expect(res.body.data.scoreDeltaFromBaseline).toBe(15.0);

      const dyn = res.body.data.sectionDynamics;
      const sec01 = dyn.find((d: any) => d.sectionCode === '01');
      const sec02 = dyn.find((d: any) => d.sectionCode === '02');
      const sec03 = dyn.find((d: any) => d.sectionCode === '03');

      expect(sec01.evolutionState).toBe('IMPROVED'); // +0.50
      expect(sec02.evolutionState).toBe('IMPROVED'); // 0.80 -> 0.80 high mark
      expect(sec03.evolutionState).toBe('REGRESSED'); // -0.50
    });
  });

  describe('5. TC-04 & TC-05: Unfinished & Abandoned Attempts Isolation', () => {
    it('does NOT convert NULL scores to 0 for in-progress attempts', async () => {
      const unfinishedAttempt = {
        id: 'att-in-progress',
        userId: TEST_USERS.STUDENT_A.id,
        status: 'IN_PROGRESS',
        score: null,
        isPassed: null,
        correctCount: null,
        wrongCount: null,
        durationSeconds: null,
        startedAt: new Date('2026-11-26T12:00:00Z'),
        submittedAt: null,
        examPaper: { title: '未完成模考' },
        answerSnapshots: [],
      };

      vi.spyOn(prisma.examAttempt, 'count').mockResolvedValue(1);
      vi.spyOn(prisma.examAttempt, 'findMany')
        .mockResolvedValueOnce([]) // no submitted records
        .mockResolvedValueOnce([unfinishedAttempt as any]);

      const res = await request(app)
        .get('/api/student/exam-history?status=ALL')
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      expect(res.status).toBe(200);
      const rec = res.body.data.records[0];
      expect(rec.status).toBe('IN_PROGRESS');
      expect(rec.score).toBeNull(); // Must remain null, NOT 0
      expect(rec.isPassed).toBeNull();
      expect(rec.correctCount).toBeNull();
      expect(rec.scoreDelta).toBeNull();
      expect(res.body.data.kpiSummary.averageScore).toBe(0);
      expect(res.body.data.kpiSummary.bestScore).toBeNull();
    });

    it('excludes IN_PROGRESS attempts from growth analytics query', async () => {
      let queriedWhere: any = null;
      vi.spyOn(prisma.examAttempt, 'findMany').mockImplementation(async ({ where }: any) => {
        queriedWhere = where;
        return [];
      });

      await request(app)
        .get('/api/student/exam-growth-analytics')
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      // Verifies database query strictly filters for status=SUBMITTED and submittedAt != null
      expect(queriedWhere.status).toBe('SUBMITTED');
      expect(queriedWhere.submittedAt).toEqual({ not: null });
    });
  });

  describe('6. TC-08: Question Reference Deleted / Missing Question Tolerance', () => {
    it('handles SetNull deleted questions gracefully without NaN or counting as wrong answer', async () => {
      const attemptWithDeletedQuestion = {
        id: 'att-deleted-q',
        userId: TEST_USERS.STUDENT_A.id,
        status: 'SUBMITTED',
        score: 80.0,
        isPassed: true,
        correctCount: 64,
        wrongCount: 16,
        durationSeconds: 2100,
        startedAt: new Date('2026-11-25T10:00:00Z'),
        submittedAt: new Date('2026-11-25T10:35:00Z'),
        examPaper: { title: '包含已廢止題之試卷' },
        answerSnapshots: [
          // Question deleted from bank: question is null
          { isCorrect: false, questionOrder: 1, question: null },
          // Valid question
          { isCorrect: true, questionOrder: 2, question: { subject: { code: '17300-01' } } },
        ],
      };

      vi.spyOn(prisma.examAttempt, 'count').mockResolvedValue(1);
      vi.spyOn(prisma.examAttempt, 'findMany')
        .mockResolvedValueOnce([{ score: 80.0, durationSeconds: 2100, submittedAt: attemptWithDeletedQuestion.submittedAt } as any])
        .mockResolvedValueOnce([attemptWithDeletedQuestion as any]);
      vi.spyOn(prisma.examAttempt, 'findFirst').mockResolvedValue(null);

      const res = await request(app)
        .get('/api/student/exam-history')
        .set('Cookie', authCookie(TOKENS.STUDENT_A));

      expect(res.status).toBe(200);
      const rec = res.body.data.records[0];
      const sec01 = rec.sectionBreakdown.find((s: any) => s.sectionCode === '01');
      expect(sec01.totalQuestions).toBe(1); // Deleted question is not counted in valid denominator
      expect(sec01.correctCount).toBe(1);
      expect(sec01.accuracyRate).toBe(1.0);
      expect(sec01.hasMissingData).toBe(true); // Flag indicates data missing present
    });
  });
});
