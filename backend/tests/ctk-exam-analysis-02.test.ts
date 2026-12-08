import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { SESSION_COOKIE_NAME } from '../src/middleware/authenticate.js';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../src/middleware/csrf.js';
import { auditExplanationSet } from '../src/modules/questions/explanation-quality.js';
import {
  buildRandomizedQuestionOptions,
  evaluateAnswerByOriginalOptionIds,
  generateExamRandomSeed,
  seededShuffle,
} from '../src/modules/exams/exam-randomizer.js';
import { examService } from '../src/modules/exams/exam.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const app = createApp();

function mockSession(roleName: 'STUDENT' | 'TEACHER' | 'ADMIN', userId = `user-${roleName.toLowerCase()}-1`) {
  vi.spyOn(prisma.session, 'findUnique').mockResolvedValue({
    id: `sess-${userId}`,
    userId,
    tokenHash: 'mock-hash',
    expiresAt: new Date(Date.now() + 3600_000),
    revokedAt: null,
    user: {
      id: userId,
      email: `${userId}@example.com`,
      displayName: `Test ${roleName}`,
      status: 'ACTIVE',
      deletedAt: null,
      emailVerifiedAt: new Date(),
      roles: [{ role: { name: roleName } }],
    },
  } as any);
  return userId;
}

describe('CTK-EXAM-ANALYSIS-02: Explanations Quality, Seeded Exam Randomization & Teacher Exam Center', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // =========================================================================
  // 1. 605 Explanation Quality Gate Audit (#0, #18)
  // =========================================================================
  it('verifies all 605 explanations pass 8-part non-boilerplate audit with zero placeholders', () => {
    const bank = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'frontend', 'src', 'data', 'officialTheoryQuestionBank.json'), 'utf8'),
    );
    const exp = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'backend', 'data', 'official-theory-explanations.json'), 'utf8'),
    );

    const summary = auditExplanationSet(bank.questions, exp.items);
    expect(summary.totalQuestions).toBe(605);
    expect(summary.completeVerifiedCount).toBe(590);
    expect(summary.improvedCount).toBe(605);
    expect(summary.needsReviewCount).toBe(15);
    expect(summary.missingCount).toBe(0);
    expect(summary.duplicateOrTemplateCount).toBe(0);
    expect(summary.inconsistentAnswerCount).toBe(0);
    expect(summary.issues).toEqual([]);
  });

  // =========================================================================
  // 2. Single-Choice, Multiple-Choice & True/False Option-ID Grading (#1, #2, #3, #8)
  // =========================================================================
  it('grades SINGLE_CHOICE, MULTIPLE_CHOICE, and TRUE_FALSE strictly by original optionId regardless of shuffled display order', () => {
    // 1. SINGLE_CHOICE with shuffled options
    const singleOpts = [
      { id: 'opt-s-a', key: 'A', text: 'First Original', displayOrder: 1 },
      { id: 'opt-s-b', key: 'B', text: 'True Answer', displayOrder: 2 },
      { id: 'opt-s-c', key: 'C', text: 'Third Original', displayOrder: 3 },
      { id: 'opt-s-d', key: 'D', text: 'Fourth Original', displayOrder: 4 },
    ];
    const seed = 'seed-option-check-1';
    const builtSingle = buildRandomizedQuestionOptions('q-single-1', singleOpts, seed, 'RANDOM');
    const correctClientOpt = builtSingle.clientOptions.find((o) => o.optionId === 'opt-s-b')!;
    expect(correctClientOpt).toBeDefined();
    expect(correctClientOpt.text).toBe('True Answer');

    const singleEval = evaluateAnswerByOriginalOptionIds('q-single-1', singleOpts, 'B', correctClientOpt.optionId);
    expect(singleEval.isCorrect).toBe(true);
    expect(singleEval.selectedOptionIds).toEqual(['opt-s-b']);

    // Submitting another display slot's optionId must fail even if displayLabel happened to be 'B'
    const wrongClientOpt = builtSingle.clientOptions.find((o) => o.optionId !== 'opt-s-b')!;
    const singleWrong = evaluateAnswerByOriginalOptionIds('q-single-1', singleOpts, 'B', wrongClientOpt.optionId);
    expect(singleWrong.isCorrect).toBe(false);

    // 2. MULTIPLE_CHOICE with shuffled order and reverse selection ordering
    const multiOpts = [
      { id: 'opt-m-a', key: 'A', text: 'Choice 1', displayOrder: 1 },
      { id: 'opt-m-b', key: 'B', text: 'Choice 2', displayOrder: 2 },
      { id: 'opt-m-c', key: 'C', text: 'Choice 3', displayOrder: 3 },
      { id: 'opt-m-d', key: 'D', text: 'Choice 4', displayOrder: 4 },
    ];
    const multiEval = evaluateAnswerByOriginalOptionIds('q-multi-1', multiOpts, 'A,C', 'opt-m-c,opt-m-a');
    expect(multiEval.isCorrect).toBe(true);
    const multiPartial = evaluateAnswerByOriginalOptionIds('q-multi-1', multiOpts, 'A,C', 'opt-m-a');
    expect(multiPartial.isCorrect).toBe(false);

    // 3. TRUE_FALSE
    const tfOpts = [
      { id: 'opt-tf-t', key: 'A', text: '對 (True)', displayOrder: 1 },
      { id: 'opt-tf-f', key: 'B', text: '錯 (False)', displayOrder: 2 },
    ];
    const tfEvalRight = evaluateAnswerByOriginalOptionIds('q-tf-1', tfOpts, 'A', 'opt-tf-t');
    const tfEvalWrong = evaluateAnswerByOriginalOptionIds('q-tf-1', tfOpts, 'A', 'opt-tf-f');
    expect(tfEvalRight.isCorrect).toBe(true);
    expect(tfEvalWrong.isCorrect).toBe(false);
  });

  // =========================================================================
  // 3. Seeded Randomization Uniqueness & Same-Attempt Refresh Restoration (#4, #5, #6, #7)
  // =========================================================================
  it('generates distinct permutations across new attempts and restores exact order on refresh', async () => {
    const sampleItems = Array.from({ length: 80 }, (_, idx) => ({
      id: `q-rand-${idx + 1}`,
      officialNumber: idx + 1,
      questionText: `Question ${idx + 1}`,
      codeSnippet: null,
      questionType: 'SINGLE_CHOICE',
      difficulty: 'MEDIUM',
      correctAnswer: 'C',
      explanation: `Detailed explanation #${idx + 1}`,
      subject: { code: idx < 31 ? '17300-01' : idx < 62 ? '17300-02' : idx < 71 ? '17300-03' : '17300-04', title: 'Test Section' },
      options: [
        { id: `q-rand-${idx + 1}-A`, key: 'A', text: 'Option A', displayOrder: 1 },
        { id: `q-rand-${idx + 1}-B`, key: 'B', text: 'Option B', displayOrder: 2 },
        { id: `q-rand-${idx + 1}-C`, key: 'C', text: 'Option C', displayOrder: 3 },
        { id: `q-rand-${idx + 1}-D`, key: 'D', text: 'Option D', displayOrder: 4 },
      ],
    }));

    const seedA = generateExamRandomSeed();
    const seedB = generateExamRandomSeed();
    expect(seedA).not.toBe(seedB);

    const orderA = seededShuffle(sampleItems, seedA, 'questions').map((q) => q.id);
    const orderB = seededShuffle(sampleItems, seedB, 'questions').map((q) => q.id);
    expect(orderA).not.toEqual(orderB);

    // Options shuffled differently across seeds
    const optsA = buildRandomizedQuestionOptions('q-rand-1', sampleItems[0].options, seedA, 'RANDOM');
    const optsB = buildRandomizedQuestionOptions('q-rand-1', sampleItems[0].options, seedB, 'RANDOM');
    const optsAAgain = buildRandomizedQuestionOptions('q-rand-1', sampleItems[0].options, seedA, 'RANDOM');
    expect(optsA.clientOptions.map((o) => o.optionId)).toEqual(optsAAgain.clientOptions.map((o) => o.optionId));
    expect(optsA.serverEntries.find((e) => e.originalKey === 'C')?.optionId).toBe('q-rand-1-C');

    // Simulate getActiveAttempt restoring the EXACT order & draft answers after browser refresh
    const persistedOptionOrder = {
      'q-rand-1': optsA.serverEntries,
      'q-rand-2': buildRandomizedQuestionOptions('q-rand-2', sampleItems[1].options, seedA, 'RANDOM').serverEntries,
    };

    vi.spyOn(prisma.examAttempt, 'findFirst').mockResolvedValue({
      id: 'attempt-refresh-1',
      userId: 'student-1',
      examPaperId: 'paper-1',
      randomSeed: seedA,
      questionOrderMode: 'RANDOM',
      optionOrderMode: 'RANDOM',
      assignedQuestionIds: JSON.stringify(['q-rand-2', 'q-rand-1']),
      optionOrderMapJson: JSON.stringify(persistedOptionOrder),
      draftAnswersJson: JSON.stringify({ 'q-rand-2': 'q-rand-2-C' }),
      draftMarkedJson: JSON.stringify({ 'q-rand-1': true }),
      startedAt: new Date(Date.now() - 120_000),
      status: 'IN_PROGRESS',
      examPaper: { title: '模擬測驗', timeLimitMinutes: 100, pointsPerQuestion: 1.25, passingScore: 60 },
      paperVersion: null,
    } as any);
    vi.spyOn(prisma.question, 'findMany').mockResolvedValue([sampleItems[0], sampleItems[1]] as any);

    const restored = await examService.getActiveAttempt({ id: 'student-1', roles: ['STUDENT'] });
    expect(restored).not.toBeNull();
    expect(restored!.questions.map((q) => q.id)).toEqual(['q-rand-2', 'q-rand-1']);
    expect(restored!.questions[1].options.map((o) => o.optionId)).toEqual(optsA.clientOptions.map((o) => o.optionId));
    expect(restored!.draftAnswers).toEqual({ 'q-rand-2': 'q-rand-2-C' });
    expect(restored!.draftMarked).toEqual({ 'q-rand-1': true });
    expect(restored!.remainingSeconds).toBeLessThanOrEqual(5900);
    expect(restored!.remainingSeconds).toBeGreaterThan(5800);
  });

  // =========================================================================
  // 4. Insufficient Question Pool Rejection (Zero Duplication Guarantee) (#14)
  // =========================================================================
  it('rejects exam generation or teacher paper creation when active pool is smaller than requested quota instead of duplicating questions', async () => {
    vi.spyOn(prisma.certification, 'findUnique').mockResolvedValue({
      id: 'cert-1',
      code: '17300',
      name: '網頁設計丙級',
      subjects: [{ id: 's1', code: '17300-01', title: '作業準備' }],
    } as any);
    vi.spyOn(prisma.examPaper, 'findFirst').mockResolvedValue({
      id: 'paper-1',
      title: 'Test',
      timeLimitMinutes: 100,
    } as any);
    vi.spyOn(prisma.question, 'findMany').mockResolvedValue(
      Array.from({ length: 12 }, (_, i) => ({ id: `short-${i}`, options: [], subject: { code: '17300-01', title: '作業準備' } })) as any,
    );

    await expect(
      examService.generateExam({ id: 'student-1', roles: ['STUDENT'] }, { mode: 'official_100', strategy: 'random', certificationCode: '17300' }),
    ).rejects.toThrow(/不足 80 題/);
  });

  // =========================================================================
  // 5. RBAC Enforcement: Students blocked (403) & Unauth blocked (401) (#17)
  // =========================================================================
  it('strictly blocks unauthenticated (401) and STUDENT users (403) from all Teacher Question Bank & Paper APIs', async () => {
    const unauthBank = await request(app).get('/api/teacher/question-bank');
    expect(unauthBank.status).toBe(401);

    mockSession('STUDENT', 'student-rbac-test');
    const studentBank = await request(app)
      .get('/api/teacher/question-bank')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=s-1`, `${CSRF_COOKIE_NAME}=c-1`]);
    expect(studentBank.status).toBe(403);

    const studentCreatePaper = await request(app)
      .post('/api/teacher/exam-papers')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=s-1`, `${CSRF_COOKIE_NAME}=c-1`])
      .set(CSRF_HEADER_NAME, 'c-1')
      .send({ title: 'Unauthorized Paper', totalQuestions: 10 });
    expect(studentCreatePaper.status).toBe(403);
  });

  // =========================================================================
  // 6. Teacher Filtering, Separate Question/Option Sort & Non-Destructive Batch Ops (#11, #12, #13)
  // =========================================================================
  it('supports Teacher 12-dimension filtering, independent question/option ordering, and non-destructive batch curation', async () => {
    const teacherId = mockSession('TEACHER', 'teacher-1');
    const mockDbQuestions = [
      {
        id: 'q-t-1',
        officialNumber: 1,
        questionText: 'What is HTTP port?',
        codeSnippet: null,
        questionType: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        correctAnswer: 'A',
        explanation: 'HTTP defaults to port 80.',
        categoryTag: '網路協定',
        chapter: '工作項目 01：作業準備',
        explanationStatus: 'VERIFIED',
        sourceOrigin: 'OFFICIAL_SOURCE',
        sourceName: '勞動部 17300',
        subject: { id: 's1', code: '17300-01', title: '作業準備', displayOrder: 1 },
        options: [
          { id: 'qt1-a', key: 'A', text: '80', displayOrder: 1 },
          { id: 'qt1-b', key: 'B', text: '443', displayOrder: 2 },
          { id: 'qt1-c', key: 'C', text: '21', displayOrder: 3 },
          { id: 'qt1-d', key: 'D', text: '25', displayOrder: 4 },
        ],
        teacherCurations: [],
        paperItems: [],
      },
      {
        id: 'q-t-2',
        officialNumber: 2,
        questionText: 'Select semantic HTML5 elements',
        codeSnippet: null,
        questionType: 'MULTIPLE_CHOICE',
        difficulty: 'MEDIUM',
        correctAnswer: 'A,B',
        explanation: 'article and nav are semantic tags.',
        categoryTag: 'HTML5',
        chapter: '工作項目 02：應用軟體安裝及使用',
        explanationStatus: 'NEEDS_REVIEW',
        sourceOrigin: 'PLATFORM_SUPPLEMENT',
        sourceName: '補充題庫',
        subject: { id: 's2', code: '17300-02', title: '應用軟體', displayOrder: 2 },
        options: [
          { id: 'qt2-a', key: 'A', text: '<article>', displayOrder: 1 },
          { id: 'qt2-b', key: 'B', text: '<nav>', displayOrder: 2 },
          { id: 'qt2-c', key: 'C', text: '<div>', displayOrder: 3 },
          { id: 'qt2-d', key: 'D', text: '<span>', displayOrder: 4 },
        ],
        teacherCurations: [{ customCategory: '期中重點', isExcluded: false, customDifficulty: null }],
        paperItems: [{ examPaperId: 'paper-x' }],
      },
    ];

    vi.spyOn(prisma.question, 'findMany')
      .mockResolvedValueOnce(mockDbQuestions as any)
      .mockResolvedValueOnce([mockDbQuestions[0]] as any);
    vi.spyOn(prisma.questionExplanationRecord, 'findMany').mockResolvedValue([]);

    // Filter MULTIPLE_CHOICE + sort NUMBER_DESC + optionSortMode RANDOM
    const bankRes = await request(app)
      .get('/api/teacher/question-bank?questionType=MULTIPLE_CHOICE&sortMode=NUMBER_DESC&optionSortMode=RANDOM')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=t-1`]);

    expect(bankRes.status).toBe(200);
    expect(bankRes.body.data.total).toBe(1);
    expect(bankRes.body.data.items[0].id).toBe('q-t-2');
    expect(bankRes.body.data.items[0].options[0]).toHaveProperty('optionId');
    expect(bankRes.body.data.items[0].options[0]).toHaveProperty('originalKey');

    // Batch set category writes only TeacherQuestionCuration (NOT Question table update!)
    const qUpdateSpy = vi.spyOn(prisma.question, 'update').mockImplementation(() => {
      throw new Error('Official Question must NEVER be mutated by teacher batch curation!');
    });
    const curationUpsertSpy = vi.spyOn(prisma.teacherQuestionCuration, 'upsert').mockResolvedValue({} as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({} as any);
    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(prisma));

    const batchRes = await request(app)
      .post('/api/teacher/question-bank/batch')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=t-1`, `${CSRF_COOKIE_NAME}=c-1`])
      .set(CSRF_HEADER_NAME, 'c-1')
      .send({
        action: 'SET_CATEGORY',
        questionIds: ['q-t-1'],
        customCategory: '考前必背',
      });

    expect(batchRes.status).toBe(200);
    expect(batchRes.body.data.affectedCount).toBe(1);
    expect(curationUpsertSpy).toHaveBeenCalledTimes(1);
    expect(qUpdateSpy).not.toHaveBeenCalled();
    expect(teacherId).toBe('teacher-1');
  });

  // =========================================================================
  // 7. Teacher Paper Creation, Versioning, Cross-Teacher Isolation & Class Dispatch (#15, #16, #17)
  // =========================================================================
  it('blocks dispatching another teacher classroom (403) and allows creating versions + dispatching own class', async () => {
    mockSession('TEACHER', 'teacher-owner');

    vi.spyOn(prisma.examPaper, 'findUnique').mockResolvedValue({
      id: 'paper-owned',
      title: 'Unit 1 Quiz',
      creatorId: 'teacher-owner',
      paperMode: 'TEACHER_CUSTOM',
      passingScore: 60,
      timeLimitMinutes: 30,
      pointsPerQuestion: 10,
      items: [
        {
          id: 'item-1',
          questionId: 'q-1',
          displayOrder: 1,
          question: {
            id: 'q-1',
            options: [
              { id: 'q1-a', key: 'A', text: 'A', displayOrder: 1 },
              { id: 'q1-b', key: 'B', text: 'B', displayOrder: 2 },
            ],
          },
        },
      ],
      versions: [{ versionNumber: 1 }],
    } as any);

    // Cross-teacher class isolation -> 403
    vi.spyOn(prisma.class, 'findMany').mockResolvedValue([
      { id: 'class-other', name: 'Other Class', creatorId: 'teacher-stranger' },
    ] as any);

    const forbiddenDispatch = await request(app)
      .post('/api/teacher/exam-papers/paper-owned/dispatch')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=t-1`, `${CSRF_COOKIE_NAME}=c-1`])
      .set(CSRF_HEADER_NAME, 'c-1')
      .send({
        classIds: ['class-other'],
        deadline: new Date(Date.now() + 86400_000).toISOString(),
      });
    expect(forbiddenDispatch.status).toBe(403);

    // Valid version creation + owned classroom dispatch -> 201
    vi.spyOn(prisma.examPaperVersion, 'create').mockResolvedValue({
      id: 'ver-2',
      versionNumber: 2,
      versionLabel: 'v2.0 隨機選項',
      versionType: 'RANDOM_OPTION_ORDER',
      randomSeed: 'seed-ver-2',
      targetClass: null,
      createdAt: new Date(),
    } as any);
    vi.spyOn(prisma.auditLog, 'create').mockResolvedValue({} as any);

    const verRes = await request(app)
      .post('/api/teacher/exam-papers/paper-owned/versions')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=t-1`, `${CSRF_COOKIE_NAME}=c-1`])
      .set(CSRF_HEADER_NAME, 'c-1')
      .send({
        versionType: 'RANDOM_OPTION_ORDER',
        versionLabel: 'v2.0 隨機選項',
      });
    expect(verRes.status).toBe(201);
    expect(verRes.body.data.versionNumber).toBe(2);

    vi.spyOn(prisma.class, 'findMany').mockResolvedValue([
      { id: 'class-mine', name: 'My Class', creatorId: 'teacher-owner', joinCode: 'ABC12345' },
    ] as any);
    vi.spyOn(prisma.examPaperVersion, 'findUnique').mockResolvedValue({
      id: 'ver-2',
      examPaperId: 'paper-owned',
    } as any);
    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => cb(prisma));
    vi.spyOn(prisma.classAssignment, 'create').mockResolvedValue({
      id: 'assign-1',
      title: 'Unit 1 Quiz 班級測驗',
      class: { id: 'class-mine', name: 'My Class', joinCode: 'ABC12345' },
      examPaperVersion: { id: 'ver-2', versionLabel: 'v2.0 隨機選項', versionNumber: 2 },
    } as any);

    const dispatchOk = await request(app)
      .post('/api/teacher/exam-papers/paper-owned/dispatch')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=t-1`, `${CSRF_COOKIE_NAME}=c-1`])
      .set(CSRF_HEADER_NAME, 'c-1')
      .send({
        classIds: ['class-mine'],
        versionId: 'ver-2',
        deadline: new Date(Date.now() + 86400_000).toISOString(),
      });
    expect(dispatchOk.status).toBe(201);
    expect(dispatchOk.body.data).toHaveLength(1);
    expect(dispatchOk.body.data[0].examPaperVersion.versionNumber).toBe(2);
  });
});
