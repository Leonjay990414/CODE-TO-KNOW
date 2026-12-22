import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { ok, fail } from '../../middleware/error.js';
import { authenticate, verifyCsrf } from '../../middleware/auth.js';

export const practiceRoutes = Router();

async function updateMasteryForChapter(profileId: string, chapter: string, isCorrect: boolean) {
  const node = await prisma.knowledgeNode.findFirst({
    where: { profileId, title: chapter },
  });
  if (!node) return;

  const existing = await prisma.userKnowledgeMastery.findUnique({
    where: { profileId_nodeId: { profileId, nodeId: node.id } },
  });

  const prevScore = existing?.score ?? 0;
  const nextScore = Math.max(0, Math.min(100, isCorrect ? prevScore + 15 : prevScore - 10));
  const level =
    nextScore >= 85
      ? 'PROFICIENT'
      : nextScore >= 65
        ? 'BASIC'
        : nextScore >= 35
          ? 'LEARNING'
          : isCorrect
            ? 'LEARNING'
            : 'NEEDS_REVIEW';

  await prisma.userKnowledgeMastery.upsert({
    where: { profileId_nodeId: { profileId, nodeId: node.id } },
    update: { score: nextScore, level, practiceCount: { increment: 1 } },
    create: { profileId, nodeId: node.id, score: nextScore, level, practiceCount: 1 },
  });
}

practiceRoutes.post('/sessions', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      bankId: z.string().uuid().optional(),
      chapter: z.string().optional(),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
      count: z.number().int().min(1).max(100).default(10),
      mode: z.enum(['INSTANT', 'REVIEW']).default('INSTANT'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '練習設定格式錯誤');

    const { bankId, chapter, difficulty, count, mode } = parsed.data;
    const questions = await prisma.question.findMany({
      where: {
        reviewStatus: 'APPROVED',
        ...(bankId ? { bankId } : {}),
        ...(chapter ? { chapter } : {}),
        ...(difficulty ? { difficulty } : {}),
        bank: {
          OR: [
            { ownerId: req.auth!.profileId },
            { visibility: 'PUBLIC' },
            { visibility: 'CLASS', classroom: { members: { some: { profileId: req.auth!.profileId } } } },
          ],
        },
      },
      include: { options: { orderBy: { sortOrder: 'asc' } }, answer: true, explanation: true },
      take: count,
    });

    const session = await prisma.practiceSession.create({
      data: {
        profileId: req.auth!.profileId,
        bankId: bankId || null,
        mode,
        totalCount: questions.length,
      },
    });

    return ok(req, res, { session, questions }, 201);
  } catch (err) {
    return next(err);
  }
});

practiceRoutes.post('/sessions/:id/answer', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const session = await prisma.practiceSession.findUnique({ where: { id: req.params.id } });
    if (!session || session.profileId !== req.auth!.profileId) {
      return fail(req, res, 403, 'FORBIDDEN', '無權限存取此練習工作階段');
    }

    const schema = z.object({
      questionId: z.string().uuid(),
      userAnswer: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '作答格式錯誤');

    const question = await prisma.question.findUnique({
      where: { id: parsed.data.questionId },
      include: { answer: true, explanation: true },
    });
    if (!question || !question.answer) {
      return fail(req, res, 404, 'NOT_FOUND', '找不到題目');
    }

    const isCorrect =
      parsed.data.userAnswer.trim().toLowerCase() === question.answer.correctAnswer.trim().toLowerCase();

    await prisma.$transaction(async (tx) => {
      await tx.practiceAnswer.create({
        data: {
          sessionId: session.id,
          questionId: question.id,
          userAnswer: parsed.data.userAnswer.trim(),
          isCorrect,
        },
      });
      if (isCorrect) {
        await tx.practiceSession.update({
          where: { id: session.id },
          data: { correctCount: { increment: 1 } },
        });
      } else {
        await tx.wrongQuestionRecord.upsert({
          where: {
            profileId_questionId: { profileId: req.auth!.profileId, questionId: question.id },
          },
          update: {
            wrongCount: { increment: 1 },
            lastWrongAt: new Date(),
            nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            isResolved: false,
          },
          create: {
            profileId: req.auth!.profileId,
            questionId: question.id,
            nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
      }
    });

    await updateMasteryForChapter(req.auth!.profileId, question.chapter, isCorrect);

    return ok(req, res, {
      isCorrect,
      correctAnswer: question.answer.correctAnswer,
      explanation: question.explanation?.explanation || '',
    });
  } catch (err) {
    return next(err);
  }
});

practiceRoutes.get('/wrong-questions', authenticate, async (req, res, next) => {
  try {
    const records = await prisma.wrongQuestionRecord.findMany({
      where: { profileId: req.auth!.profileId, isResolved: false },
      include: {
        question: { include: { options: true, answer: true, explanation: true } },
      },
      orderBy: { nextReviewAt: 'asc' },
    });
    return ok(req, res, { records });
  } catch (err) {
    return next(err);
  }
});

practiceRoutes.post('/bookmarks', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({ questionId: z.string().uuid(), note: z.string().max(500).optional() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '參數錯誤');

    const bookmark = await prisma.bookmark.upsert({
      where: {
        profileId_questionId: { profileId: req.auth!.profileId, questionId: parsed.data.questionId },
      },
      update: { note: parsed.data.note || null },
      create: {
        profileId: req.auth!.profileId,
        questionId: parsed.data.questionId,
        note: parsed.data.note || null,
      },
    });
    return ok(req, res, { bookmark }, 201);
  } catch (err) {
    return next(err);
  }
});

practiceRoutes.get('/exams', authenticate, async (req, res, next) => {
  try {
    const exams = await prisma.mockExam.findMany({
      where: {
        OR: [
          { creatorId: req.auth!.profileId },
          { bank: { visibility: 'PUBLIC' } },
          { bank: { visibility: 'CLASS', classroom: { members: { some: { profileId: req.auth!.profileId } } } } },
        ],
      },
      include: {
        _count: { select: { questions: true, attempts: true } },
        attempts: {
          where: { profileId: req.auth!.profileId },
          orderBy: { startedAt: 'desc' },
          take: 5,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return ok(req, res, { exams });
  } catch (err) {
    return next(err);
  }
});

practiceRoutes.post('/exams', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      bankId: z.string().uuid(),
      title: z.string().min(1).max(160),
      durationMinutes: z.number().int().min(5).max(300).default(30),
      passingScore: z.number().int().min(0).max(100).default(60),
      questionCount: z.number().int().min(1).max(100).default(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '模擬考參數錯誤');

    const questions = await prisma.question.findMany({
      where: { bankId: parsed.data.bankId, reviewStatus: 'APPROVED' },
      take: parsed.data.questionCount,
    });
    if (questions.length === 0) {
      return fail(req, res, 400, 'NO_QUESTIONS', '此題庫目前沒有已審核的正式題目');
    }

    const pointsEach = Math.max(1, Math.floor(100 / questions.length));
    const exam = await prisma.mockExam.create({
      data: {
        creatorId: req.auth!.profileId,
        bankId: parsed.data.bankId,
        title: parsed.data.title.trim(),
        durationMinutes: parsed.data.durationMinutes,
        passingScore: parsed.data.passingScore,
        totalPoints: pointsEach * questions.length,
        questions: {
          create: questions.map((q, idx) => ({
            questionId: q.id,
            points: pointsEach,
            sortOrder: idx,
          })),
        },
      },
      include: { questions: { include: { question: { include: { options: true } } } } },
    });

    return ok(req, res, { exam }, 201);
  } catch (err) {
    return next(err);
  }
});

practiceRoutes.post('/exams/:id/start', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const exam = await prisma.mockExam.findUnique({
      where: { id: req.params.id },
      include: {
        questions: {
          orderBy: { sortOrder: 'asc' },
          include: { question: { include: { options: { orderBy: { sortOrder: 'asc' } } } } },
        },
      },
    });
    if (!exam) return fail(req, res, 404, 'NOT_FOUND', '找不到模擬考');

    const attempt = await prisma.examAttempt.create({
      data: {
        examId: exam.id,
        profileId: req.auth!.profileId,
      },
    });

    return ok(req, res, { attempt, exam }, 201);
  } catch (err) {
    return next(err);
  }
});

practiceRoutes.post('/exams/attempts/:attemptId/submit', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const attempt = await prisma.examAttempt.findUnique({
      where: { id: req.params.attemptId },
      include: {
        exam: {
          include: {
            questions: {
              include: { question: { include: { answer: true, explanation: true } } },
            },
          },
        },
      },
    });
    if (!attempt || attempt.profileId !== req.auth!.profileId) {
      return fail(req, res, 403, 'FORBIDDEN', '無權限交卷');
    }
    if (attempt.status === 'SUBMITTED') {
      return fail(req, res, 409, 'ALREADY_SUBMITTED', '此場測驗已交卷');
    }

    const answersMap = (req.body?.answers || {}) as Record<string, string>;
    let earnedScore = 0;
    let correctCount = 0;
    const details: Array<{
      questionId: string;
      userAnswer: string;
      correctAnswer: string;
      isCorrect: boolean;
      explanation: string;
    }> = [];

    for (const item of attempt.exam.questions) {
      const q = item.question;
      const userAns = String(answersMap[q.id] || '').trim();
      const correctAns = (q.answer?.correctAnswer || '').trim();
      const isCorrect = Boolean(userAns && userAns.toLowerCase() === correctAns.toLowerCase());
      if (isCorrect) {
        earnedScore += item.points;
        correctCount++;
      }
      details.push({
        questionId: q.id,
        userAnswer: userAns,
        correctAnswer: correctAns,
        isCorrect,
        explanation: q.explanation?.explanation || '',
      });
    }

    const total = attempt.exam.questions.length || 1;
    const accuracy = Math.round((correctCount / total) * 100);
    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - attempt.startedAt.getTime()) / 1000)
    );

    const updated = await prisma.$transaction(async (tx) => {
      for (const d of details) {
        await tx.examAnswer.upsert({
          where: { attemptId_questionId: { attemptId: attempt.id, questionId: d.questionId } },
          update: { userAnswer: d.userAnswer, isCorrect: d.isCorrect },
          create: {
            attemptId: attempt.id,
            questionId: d.questionId,
            userAnswer: d.userAnswer,
            isCorrect: d.isCorrect,
            pointsEarned: d.isCorrect ? Math.round(earnedScore / Math.max(1, correctCount)) : 0,
          },
        });
        if (!d.isCorrect) {
          await tx.wrongQuestionRecord.upsert({
            where: {
              profileId_questionId: { profileId: req.auth!.profileId, questionId: d.questionId },
            },
            update: { wrongCount: { increment: 1 }, lastWrongAt: new Date(), isResolved: false },
            create: { profileId: req.auth!.profileId, questionId: d.questionId },
          });
        }
      }

      return tx.examAttempt.update({
        where: { id: attempt.id },
        data: {
          status: 'SUBMITTED',
          score: earnedScore,
          accuracy,
          durationSeconds,
          submittedAt: new Date(),
        },
      });
    });

    for (const item of attempt.exam.questions) {
      const d = details.find((x) => x.questionId === item.questionId);
      if (d) await updateMasteryForChapter(req.auth!.profileId, item.question.chapter, d.isCorrect);
    }

    return ok(req, res, {
      attempt: updated,
      passed: earnedScore >= attempt.exam.passingScore,
      correctCount,
      totalQuestions: total,
      details,
    });
  } catch (err) {
    return next(err);
  }
});
