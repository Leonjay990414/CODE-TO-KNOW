import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { ok, fail } from '../../middleware/error.js';
import { authenticate, verifyCsrf } from '../../middleware/auth.js';

export const learningRoutes = Router();

learningRoutes.get('/dashboard', authenticate, async (req, res, next) => {
  try {
    const profileId = req.auth!.profileId;
    const [
      notesCount,
      wrongDueCount,
      practiceStats,
      examAttempts,
      studyPlans,
      achievements,
      calendarEvents,
    ] = await Promise.all([
      prisma.userNote.count({ where: { profileId } }),
      prisma.wrongQuestionRecord.count({
        where: { profileId, isResolved: false, nextReviewAt: { lte: new Date() } },
      }),
      prisma.practiceSession.aggregate({
        where: { profileId },
        _sum: { totalCount: true, correctCount: true },
        _count: { id: true },
      }),
      prisma.examAttempt.findMany({
        where: { profileId, status: 'SUBMITTED' },
        orderBy: { submittedAt: 'desc' },
        take: 10,
        include: { exam: { select: { title: true, passingScore: true } } },
      }),
      prisma.studyPlan.findMany({
        where: { profileId },
        include: { tasks: { orderBy: { dueDate: 'asc' } } },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.learningAchievement.findMany({ where: { profileId }, orderBy: { unlockedAt: 'desc' } }),
      prisma.learningCalendarEvent.findMany({
        where: { profileId },
        orderBy: { scheduledAt: 'asc' },
        take: 20,
      }),
    ]);

    return ok(req, res, {
      notesCount,
      wrongDueCount,
      practiceSessions: practiceStats._count.id,
      totalPracticedQuestions: practiceStats._sum.totalCount || 0,
      totalCorrectQuestions: practiceStats._sum.correctCount || 0,
      examAttempts,
      studyPlans,
      achievements,
      calendarEvents,
    });
  } catch (err) {
    return next(err);
  }
});

learningRoutes.get('/notes', authenticate, async (req, res, next) => {
  try {
    const q = (req.query.q as string | undefined)?.trim();
    const notes = await prisma.userNote.findMany({
      where: {
        profileId: req.auth!.profileId,
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { content: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: 'desc' },
    });
    return ok(req, res, { notes });
  } catch (err) {
    return next(err);
  }
});

learningRoutes.post('/notes', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(1).max(160),
      content: z.string().min(1).max(20000),
      tags: z.array(z.string()).default([]),
      materialId: z.string().uuid().optional(),
      questionId: z.string().uuid().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '筆記格式錯誤');

    const note = await prisma.userNote.create({
      data: {
        profileId: req.auth!.profileId,
        title: parsed.data.title.trim(),
        content: parsed.data.content.trim(),
        tags: parsed.data.tags,
        materialId: parsed.data.materialId || null,
        questionId: parsed.data.questionId || null,
      },
    });
    return ok(req, res, { note }, 201);
  } catch (err) {
    return next(err);
  }
});

learningRoutes.delete('/notes/:id', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const note = await prisma.userNote.findUnique({ where: { id: req.params.id } });
    if (!note || note.profileId !== req.auth!.profileId) {
      return fail(req, res, 403, 'FORBIDDEN', '無權限刪除此筆記');
    }
    await prisma.userNote.delete({ where: { id: note.id } });
    return ok(req, res, { deleted: true });
  } catch (err) {
    return next(err);
  }
});

learningRoutes.post('/study-plans', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(1).max(120),
      goal: z.string().min(1).max(500),
      targetDate: z.string(),
      dailyMinutes: z.number().int().min(10).max(480).default(30),
      tasks: z.array(z.object({ title: z.string(), dueDate: z.string() })).default([]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '學習計畫格式錯誤');

    const plan = await prisma.studyPlan.create({
      data: {
        profileId: req.auth!.profileId,
        title: parsed.data.title.trim(),
        goal: parsed.data.goal.trim(),
        targetDate: new Date(parsed.data.targetDate),
        dailyMinutes: parsed.data.dailyMinutes,
        tasks: {
          create: parsed.data.tasks.map((t) => ({
            title: t.title.trim(),
            dueDate: new Date(t.dueDate),
          })),
        },
      },
      include: { tasks: true },
    });
    return ok(req, res, { plan }, 201);
  } catch (err) {
    return next(err);
  }
});

learningRoutes.get('/search', authenticate, async (req, res, next) => {
  try {
    const q = (req.query.q as string | undefined)?.trim() || '';
    if (!q) return ok(req, res, { materials: [], banks: [], notes: [], nodes: [] });

    const pid = req.auth!.profileId;
    const [materials, banks, notes, nodes] = await Promise.all([
      prisma.learningMaterial.findMany({
        where: { ownerId: pid, title: { contains: q, mode: 'insensitive' } },
        select: { id: true, title: true, subject: true },
        take: 10,
      }),
      prisma.questionBank.findMany({
        where: { ownerId: pid, title: { contains: q, mode: 'insensitive' } },
        select: { id: true, title: true, subject: true },
        take: 10,
      }),
      prisma.userNote.findMany({
        where: { profileId: pid, title: { contains: q, mode: 'insensitive' } },
        select: { id: true, title: true },
        take: 10,
      }),
      prisma.knowledgeNode.findMany({
        where: { profileId: pid, title: { contains: q, mode: 'insensitive' } },
        select: { id: true, title: true, category: true },
        take: 10,
      }),
    ]);

    return ok(req, res, { materials, banks, notes, nodes });
  } catch (err) {
    return next(err);
  }
});

learningRoutes.get('/export', authenticate, async (req, res, next) => {
  try {
    const pid = req.auth!.profileId;
    const [profile, notes, examAttempts, wrongQuestions] = await Promise.all([
      prisma.profile.findUnique({
        where: { id: pid },
        select: { id: true, email: true, nickname: true, role: true, createdAt: true },
      }),
      prisma.userNote.findMany({ where: { profileId: pid } }),
      prisma.examAttempt.findMany({ where: { profileId: pid } }),
      prisma.wrongQuestionRecord.findMany({ where: { profileId: pid } }),
    ]);

    await prisma.dataExportRequest.create({
      data: { profileId: pid, status: 'COMPLETED', completedAt: new Date() },
    });

    return ok(req, res, {
      exportedAt: new Date().toISOString(),
      profile,
      notes,
      examAttempts,
      wrongQuestions,
    });
  } catch (err) {
    return next(err);
  }
});
