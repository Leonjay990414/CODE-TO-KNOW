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

function mockSession(roleName: 'STUDENT' | 'TEACHER' | 'ADMIN', userId = `user-${roleName.toLowerCase()}-exp-1`) {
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

describe('CTK Deep Pedagogical Explanations & Personalized AI Wrong Analysis', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('verifies all 605 official explanations contain zero meaningless boilerplate and complete distractor analyses', () => {
    const expPath = path.join(ROOT, 'backend', 'data', 'official-theory-explanations.json');
    const data = JSON.parse(fs.readFileSync(expPath, 'utf8'));

    expect(data.totalQuestions).toBe(605);
    expect(data.items).toHaveLength(605);
    expect(data.needsReviewCount).toBe(15);

    const banned = [
      '依據勞動部技能檢定 173003A17 官方規範，本題正確解答為',
      '此選項錯誤',
      '本題正確答案為',
      '官方答案為',
    ];

    for (const item of data.items) {
      expect(item.distractorAnalysis).toHaveLength(3);
      expect(item.examPoint.length).toBeGreaterThan(10);
      expect(item.correctAnalysis.length).toBeGreaterThan(20);
      const joined = `${item.examPoint} ${item.correctAnalysis} ${item.practicalApplication} ${item.memoryTip} ${item.distractorAnalysis
        .map((d: any) => `${d.reason} ${d.confusionNote} ${d.whenApplicable}`)
        .join(' ')}`;
      for (const b of banned) {
        expect(joined).not.toContain(b);
      }
    }

    const ipv6Errata = data.items.find((i: any) => i.questionId === 'q17300-01-141');
    expect(ipv6Errata.status).toBe('NEEDS_REVIEW');
    expect(ipv6Errata.reviewReason).toContain('RFC');

    expect(new Set(PRISMA_MODEL_OWNERSHIP_INVENTORY.map((m) => m.model)).has('QuestionExplanationRecord')).toBe(true);
  });

  it('serves guest explanation publicly without personalization and blocks unauthenticated personalized analysis', async () => {
    vi.spyOn(prisma.questionExplanationRecord, 'findUnique').mockResolvedValue(null);

    const pubRes = await request(app).get('/api/questions/deep-explanation/q17300-01-002');
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.explanation.questionId).toBe('q17300-01-002');
    expect(pubRes.body.data.explanation.distractorAnalysis).toHaveLength(3);
    expect(pubRes.body.data.personalization).toBeNull();

    const unauthAnalyze = await request(app)
      .post('/api/questions/deep-explanation/q17300-01-002/analyze')
      .set('Cookie', `${CSRF_COOKIE_NAME}=csrf-exp-1`)
      .set(CSRF_HEADER_NAME, 'csrf-exp-1')
      .send({ selectedAnswer: 'B' });
    expect(unauthAnalyze.status).toBe(401);
  });

  it('provides strictly owner-scoped personalized wrong-question diagnosis and AI followup Q&A', async () => {
    const studentId = mockSession('STUDENT', 'student-ai-1');

    // Forged userId IDOR rejected -> 403
    const forgedRes = await request(app)
      .post('/api/questions/deep-explanation/q17300-01-002/analyze')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-ai`])
      .set(CSRF_HEADER_NAME, 'csrf-ai')
      .send({ userId: 'victim-student-999', selectedAnswer: 'B' });
    expect(forgedRes.status).toBe(403);
    expect(forgedRes.body?.error?.code).toBe('OWNERSHIP_FORBIDDEN');

    vi.spyOn(prisma.questionExplanationRecord, 'findUnique').mockResolvedValue(null);
    const wrongSpy = vi.spyOn(prisma.wrongQuestionRecord, 'findMany').mockResolvedValue([
      {
        userId: studentId,
        wrongCount: 2,
        consecutiveCorrectCount: 0,
        masteryStatus: 'UNRESOLVED',
        lastUserAnswer: 'B',
        lastAttemptAt: new Date(),
        question: { id: 'db-q-2', officialNumber: 2, subject: { code: '17300-01' } },
      },
    ] as any);
    vi.spyOn(prisma.unitProgress, 'findFirst').mockResolvedValue({
      userId: studentId,
      completedQuestions: 25,
      accuracyRate: 0.64,
    } as any);
    vi.spyOn(prisma.userResourceAnnotation, 'findUnique').mockResolvedValue({
      personalNote: '記得 HTTP 是傳輸協定，WWW 才是全球資訊網',
    } as any);

    const analyzeRes = await request(app)
      .post('/api/questions/deep-explanation/q17300-01-002/analyze')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-ai`])
      .set(CSRF_HEADER_NAME, 'csrf-ai')
      .send({ selectedAnswer: 'B' });

    expect(analyzeRes.status).toBe(200);
    expect(wrongSpy).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: studentId } }));
    expect(analyzeRes.body.data.personalization.isWrong).toBe(true);
    expect(analyzeRes.body.data.personalization.selectedDistractor.key).toBe('B');
    expect(analyzeRes.body.data.personalization.history.previousWrongCount).toBe(2);
    expect(analyzeRes.body.data.personalization.personalizedNarrative).toContain('答錯 2 次');
    expect(analyzeRes.body.data.personalization.personalizedNarrative).toContain('64%');

    const followupRes = await request(app)
      .post('/api/questions/deep-explanation/q17300-01-002/followup')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-ai`])
      .set(CSRF_HEADER_NAME, 'csrf-ai')
      .send({ prompt: '我之前為什麼一直錯這類題目？', selectedAnswer: 'B' });

    expect(followupRes.status).toBe(200);
    expect(followupRes.body.data.groundedInRealHistory).toBe(true);
    expect(followupRes.body.data.reply).toContain('2 次');
  });

  it('enforces ADMIN-only RBAC on explanation governance and forces AI_DRAFT into DRAFT status', async () => {
    mockSession('TEACHER', 'teacher-not-admin');
    const teacherRes = await request(app)
      .get('/api/admin/question-explanations')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`]);
    expect(teacherRes.status).toBe(403);

    const adminId = mockSession('ADMIN', 'admin-exp-1');
    vi.spyOn(prisma.questionExplanationRecord, 'findMany').mockResolvedValue([]);
    const listRes = await request(app)
      .get('/api/admin/question-explanations?status=NEEDS_REVIEW')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`]);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.summary.total).toBe(605);
    expect(listRes.body.data.summary.needsReviewCount).toBe(15);

    vi.spyOn(prisma.questionExplanationRecord, 'findUnique').mockResolvedValue(null);
    const auditLogs: any[] = [];
    vi.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        questionExplanationRecord: {
          findUnique: vi.fn().mockResolvedValue(null),
          upsert: vi.fn().mockImplementation(async ({ create }: any) => ({
            ...create,
            id: 'exp-uuid-1',
            createdAt: new Date(),
            updatedAt: new Date(),
          })),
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

    const draftRes = await request(app)
      .post('/api/admin/question-explanations/q17300-01-141/regenerate-draft')
      .set('Cookie', [`${SESSION_COOKIE_NAME}=raw-sess`, `${CSRF_COOKIE_NAME}=csrf-adm-exp`])
      .set(CSRF_HEADER_NAME, 'csrf-adm-exp')
      .send({});

    expect(draftRes.status).toBe(200);
    expect(draftRes.body.data.status).toBe('DRAFT');
    expect(draftRes.body.data.source).toBe('AI_DRAFT');
    expect(draftRes.body.data.version).toBe(3);
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0].action).toBe('ADMIN_EXPLANATION_DRAFT_GENERATED');
    expect(auditLogs[0].userId).toBe(adminId);
  });
});
