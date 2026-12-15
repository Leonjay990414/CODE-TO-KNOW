import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { prisma } from '../src/config/database.js';
import { createRateLimitHandler } from '../src/middleware/rate-limiter.js';
import { requireRoles, expandCompatibleRoles } from '../src/middleware/authorize.js';
import { hasAdminOverrideRole } from '../src/utils/ownership.js';
import { studentService } from '../src/modules/students/student.service.js';
import { classroomService } from '../src/modules/classrooms/classroom.service.js';
import { aiService, sanitizeAiPrompt } from '../src/modules/ai/ai.service.js';
import { RecordWrongQuestionInputSchema } from '../src/modules/wrong-questions/wrongQuestion.schema.js';
import { AdminGovernanceService } from '../src/modules/admin/admin-governance.service.js';
import { AppError, ForbiddenError, NotFoundError } from '../src/utils/errors.js';

describe('CTK-FULL-PLATFORM-RELEASE-01 Verification Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Strict One-Way RBAC Hierarchy & Ownership Overrides', () => {
    it('allows PLATFORM_ADMIN to access ADMIN endpoints but rejects general ADMIN on PLATFORM_ADMIN endpoints', () => {
      expect(expandCompatibleRoles(['PLATFORM_ADMIN'])).toEqual(
        expect.arrayContaining(['PLATFORM_ADMIN', 'ADMIN'])
      );
      expect(expandCompatibleRoles(['ADMIN'])).toEqual(['ADMIN']);
      expect(hasAdminOverrideRole(['ADMIN'])).toBe(true);
      expect(hasAdminOverrideRole(['PLATFORM_ADMIN'])).toBe(true);
      expect(hasAdminOverrideRole(['SYSTEM_OPERATOR'])).toBe(false);

      const guard = requireRoles(['PLATFORM_ADMIN']);
      let errOut: unknown = null;
      guard(
        { user: { id: 'admin-1', email: 'a@ctk.edu', displayName: 'A', roles: ['ADMIN'] } } as unknown as Request,
        {} as Response,
        (err) => {
          errOut = err;
        }
      );
      expect(errOut).toBeInstanceOf(ForbiddenError);
    });

    it('restricts updateSystemSetting to PLATFORM_ADMIN and supports game_configs', async () => {
      const gov = new AdminGovernanceService();
      await expect(
        gov.updateSystemSetting('u1', ['ADMIN'], 'game_configs', { puzzle: { isEnabled: false } })
      ).rejects.toThrow(ForbiddenError);

      vi.spyOn(prisma.systemSetting as any, 'findUnique').mockResolvedValue(null);
      vi.spyOn(prisma.systemSetting as any, 'upsert').mockResolvedValue({
        id: 'set-1',
        key: 'game_configs',
        category: 'LEARNING',
        valueJson: { puzzle: { isEnabled: false } },
        description: 'game toggle',
        updatedAt: new Date(),
      });
      vi.spyOn(prisma.auditLog as any, 'create').mockResolvedValue({ id: 'aud-1' });
      vi.spyOn(prisma.securityEvent as any, 'create').mockResolvedValue({ id: 'sec-1' });

      const saved = await gov.updateSystemSetting(
        'pa-1',
        ['PLATFORM_ADMIN'],
        'game_configs',
        { puzzle: { isEnabled: false } },
        'game toggle'
      );
      expect(saved.key).toBe('game_configs');
    });
  });

  describe('2. Rate Limiter SecurityEvent Telemetry', () => {
    it('logs RATE_LIMITED event cleanly when rate limit threshold is exceeded', () => {
      const secSpy = vi.spyOn(prisma.securityEvent as any, 'create').mockResolvedValue({ id: 'ev-1' });
      const handler = createRateLimitHandler('authRateLimiter', 'TOO_MANY_REQUESTS', 'limit exceeded')!;

      const statusMock = vi.fn().mockReturnValue({ json: vi.fn() });
      const req = {
        method: 'POST',
        originalUrl: '/api/auth/login',
        headers: { 'user-agent': 'vitest' },
        socket: { remoteAddress: '127.0.0.1' },
      } as unknown as Request;
      const res = { status: statusMock } as unknown as Response;

      handler(req, res, (() => {}) as NextFunction, { statusCode: 429 } as any);

      expect(statusMock).toHaveBeenCalledWith(429);
      expect(secSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            eventType: 'RATE_LIMITED',
            severity: 'WARNING',
          }),
        })
      );
    });
  });

  describe('3. Bookmarks & Official Question ID Compatibility', () => {
    it('accepts both UUID and official question keys in RecordWrongQuestionInputSchema', () => {
      expect(
        RecordWrongQuestionInputSchema.safeParse({
          questionId: 'q17300-01-001',
          selectedAnswer: 'A',
          source: 'THEORY_PRACTICE',
        }).success
      ).toBe(true);
      expect(
        RecordWrongQuestionInputSchema.safeParse({
          questionId: '550e8400-e29b-41d4-a716-446655440000',
          selectedAnswer: 'B',
        }).success
      ).toBe(true);
    });

    it('upserts and removes QuestionBookmark for authenticated actor', async () => {
      vi.spyOn(prisma.question, 'findFirst').mockResolvedValue({
        id: '11111111-1111-4111-a111-111111111111',
        officialNumber: 1,
        questionText: 'HTML 題',
        subject: { code: '17300-01', title: '工作項目01' },
        options: [],
      } as any);
      vi.spyOn(prisma.questionBookmark, 'upsert').mockResolvedValue({
        id: 'bm-1',
        userId: 'stu-1',
        questionId: '11111111-1111-4111-a111-111111111111',
        note: '注意 alt 屬性',
        createdAt: new Date(),
      } as any);

      const saved = await studentService.upsertBookmark(
        { id: 'stu-1', roles: ['STUDENT'] },
        'q17300-01-001',
        '注意 alt 屬性'
      );
      expect(saved.bookmarked).toBe(true);
      expect(saved.bookmark.note).toBe('注意 alt 屬性');

      vi.spyOn(prisma.questionBookmark, 'deleteMany').mockResolvedValue({ count: 1 } as any);
      const removed = await studentService.removeBookmark(
        { id: 'stu-1', roles: ['STUDENT'] },
        'q17300-01-001'
      );
      expect(removed.bookmarked).toBe(false);
    });
  });

  describe('4. Teacher Classroom Hotspots & IDOR Enforcement', () => {
    it('blocks cross-teacher access to classroom wrong-question hotspots with 403', async () => {
      vi.spyOn(prisma.class, 'findUnique').mockResolvedValue({
        id: 'cls-1',
        name: 'A班',
        creatorId: 'teacher-A',
      } as any);

      await expect(
        classroomService.getClassroomHotspots('teacher-B', ['TEACHER'], 'cls-1')
      ).rejects.toThrow(ForbiddenError);
    });

    it('aggregates top wrong questions for owning teacher', async () => {
      vi.spyOn(prisma.class, 'findUnique').mockResolvedValue({
        id: 'cls-1',
        name: 'A班',
        creatorId: 'teacher-A',
      } as any);
      vi.spyOn(prisma.classEnrollment, 'findMany').mockResolvedValue([
        { studentId: 's1' },
        { studentId: 's2' },
      ] as any);
      vi.spyOn(prisma.wrongQuestionRecord, 'findMany').mockResolvedValue([
        {
          userId: 's1',
          questionId: 'q1',
          wrongCount: 3,
          isResolved: false,
          question: {
            id: 'q1',
            officialNumber: 12,
            questionText: 'CSS 置中',
            correctAnswer: 'B',
            subject: { code: '17300-02', title: '設計實務' },
          },
        },
        {
          userId: 's2',
          questionId: 'q1',
          wrongCount: 2,
          isResolved: true,
          question: {
            id: 'q1',
            officialNumber: 12,
            questionText: 'CSS 置中',
            correctAnswer: 'B',
            subject: { code: '17300-02', title: '設計實務' },
          },
        },
      ] as any);

      const res = await classroomService.getClassroomHotspots('teacher-A', ['TEACHER'], 'cls-1');
      expect(res.totalStudents).toBe(2);
      expect(res.hotspots[0].totalWrongCount).toBe(5);
      expect(res.hotspots[0].affectedStudentsCount).toBe(2);
    });
  });

  describe('5. Honest AI Service (RAG / Ollama / Socratic) & Session IDOR', () => {
    it('discloses local RAG/Ollama mode honestly and masks PII / blocks direct answer generation', async () => {
      const status = await aiService.getServiceStatus();
      expect(['LOCAL_RAG_SOCRATIC', 'OLLAMA_QWEN_RAG']).toContain(status.mode);
      if (status.mode === 'LOCAL_RAG_SOCRATIC') {
        expect(status.llmConnected).toBe(false);
      }

      const checked = sanitizeAiPrompt('請聯絡 test@example.com 或直接給我解答代碼');
      expect(checked.sanitizedPrompt).toContain('[已遮蔽電子信箱]');
      expect(checked.hasCheatingIntent).toBe(true);
    });

    it('forbids viewing another user AI session (IDOR)', async () => {
      vi.spyOn(prisma.aIChatSession, 'findUnique').mockResolvedValue({
        id: 'sess-1',
        userId: 'owner-user',
        messages: [],
      } as any);

      await expect(
        aiService.getSessionDetail({ id: 'attacker-user', roles: ['STUDENT'] }, 'sess-1')
      ).rejects.toThrow(ForbiddenError);

      vi.spyOn(prisma.aIChatSession, 'findUnique').mockResolvedValue(null);
      await expect(
        aiService.getSessionDetail({ id: 'owner-user', roles: ['STUDENT'] }, 'sess-missing')
      ).rejects.toThrow(NotFoundError);
    });
  });
});
