import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { ok, fail } from '../../middleware/error.js';
import { authenticate, verifyCsrf } from '../../middleware/auth.js';
import { randomToken, sha256 } from '../../utils/crypto.js';

export const questionBanksRoutes = Router();

questionBanksRoutes.get('/', authenticate, async (req, res, next) => {
  try {
    const search = (req.query.q as string | undefined)?.trim();
    const visibilityFilter = req.query.visibility as string | undefined;

    const banks = await prisma.questionBank.findMany({
      where: {
        AND: [
          {
            OR: [
              { ownerId: req.auth!.profileId },
              { visibility: 'PUBLIC' },
              {
                visibility: 'CLASS',
                classroom: {
                  members: { some: { profileId: req.auth!.profileId } },
                },
              },
            ],
          },
          ...(search
            ? [{ OR: [{ title: { contains: search, mode: 'insensitive' as const } }, { subject: { contains: search, mode: 'insensitive' as const } }] }]
            : []),
          ...(visibilityFilter && ['PRIVATE', 'CLASS', 'PUBLIC'].includes(visibilityFilter)
            ? [{ visibility: visibilityFilter as 'PRIVATE' | 'CLASS' | 'PUBLIC' }]
            : []),
        ],
      },
      include: {
        _count: { select: { questions: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return ok(req, res, { banks });
  } catch (err) {
    return next(err);
  }
});

questionBanksRoutes.post('/', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(1).max(120),
      description: z.string().max(500).optional(),
      subject: z.string().min(1).max(80).default('綜合學科'),
      category: z.string().min(1).max(80).default('自建題庫'),
      visibility: z.enum(['PRIVATE', 'CLASS', 'PUBLIC']).default('PRIVATE'),
      classId: z.string().uuid().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '題庫資料格式錯誤');

    if (parsed.data.visibility === 'PUBLIC' && req.auth!.role === 'LEARNER') {
      return fail(req, res, 403, 'FORBIDDEN', '僅已核准教育者或管理員可發布公開題庫');
    }

    const bank = await prisma.questionBank.create({
      data: {
        ownerId: req.auth!.profileId,
        title: parsed.data.title.trim(),
        description: parsed.data.description?.trim() || null,
        subject: parsed.data.subject.trim(),
        category: parsed.data.category.trim(),
        visibility: parsed.data.visibility,
        classId: parsed.data.classId || null,
      },
    });

    return ok(req, res, { bank }, 201);
  } catch (err) {
    return next(err);
  }
});

questionBanksRoutes.get('/:id', authenticate, async (req, res, next) => {
  try {
    const bank = await prisma.questionBank.findUnique({
      where: { id: req.params.id },
      include: {
        questions: {
          include: { options: { orderBy: { sortOrder: 'asc' } }, answer: true, explanation: true, tags: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!bank) return fail(req, res, 404, 'NOT_FOUND', '找不到題庫');

    const isOwner = bank.ownerId === req.auth!.profileId;
    const isAdmin = req.auth!.role === 'ADMIN';
    if (!isOwner && !isAdmin && bank.visibility === 'PRIVATE') {
      return fail(req, res, 403, 'FORBIDDEN', '無權限存取此私人題庫');
    }

    return ok(req, res, { bank });
  } catch (err) {
    return next(err);
  }
});

questionBanksRoutes.post('/:id/questions', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const bank = await prisma.questionBank.findUnique({ where: { id: req.params.id } });
    if (!bank) return fail(req, res, 404, 'NOT_FOUND', '找不到題庫');
    if (bank.ownerId !== req.auth!.profileId && req.auth!.role !== 'ADMIN') {
      return fail(req, res, 403, 'FORBIDDEN', '無權限編輯此題庫');
    }

    const schema = z.object({
      type: z
        .enum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'FILL_BLANK', 'SHORT_ANSWER'])
        .default('SINGLE_CHOICE'),
      stem: z.string().min(2).max(2000),
      chapter: z.string().min(1).max(100).default('核心概念'),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
      options: z
        .array(z.object({ label: z.string(), text: z.string(), isCorrect: z.boolean() }))
        .default([]),
      correctAnswer: z.string().min(1).max(1000),
      explanation: z.string().max(2000).default(''),
      tags: z.array(z.string()).default([]),
      sourcePage: z.number().int().positive().optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '題目格式錯誤');
    const d = parsed.data;
    const contentHash = sha256(`${d.stem.trim()}|${d.correctAnswer.trim()}`);

    const duplicate = await prisma.question.findFirst({
      where: { bankId: bank.id, contentHash },
    });
    if (duplicate) {
      return fail(req, res, 409, 'DUPLICATE_QUESTION', '題庫中已存在相同題目');
    }

    const question = await prisma.question.create({
      data: {
        bankId: bank.id,
        type: d.type,
        stem: d.stem.trim(),
        chapter: d.chapter.trim(),
        difficulty: d.difficulty,
        sourcePage: d.sourcePage ?? null,
        reviewStatus: 'APPROVED',
        contentHash,
        options: {
          create: d.options.map((o, idx) => ({
            label: o.label,
            text: o.text,
            isCorrect: o.isCorrect,
            sortOrder: idx,
          })),
        },
        answer: { create: { correctAnswer: d.correctAnswer.trim() } },
        explanation: { create: { explanation: d.explanation.trim() || '無補充解析' } },
        tags: { create: d.tags.map((name) => ({ name })) },
      },
      include: { options: true, answer: true, explanation: true, tags: true },
    });

    return ok(req, res, { question }, 201);
  } catch (err) {
    return next(err);
  }
});

questionBanksRoutes.post('/:id/candidates/review', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const bank = await prisma.questionBank.findUnique({ where: { id: req.params.id } });
    if (!bank) return fail(req, res, 404, 'NOT_FOUND', '找不到題庫');
    if (bank.ownerId !== req.auth!.profileId && req.auth!.role !== 'ADMIN') {
      return fail(req, res, 403, 'FORBIDDEN', '無權限審核此題庫候選題');
    }

    const schema = z.object({
      questionId: z.string().uuid(),
      decision: z.enum(['APPROVED', 'REJECTED']),
      editedStem: z.string().optional(),
      editedAnswer: z.string().optional(),
      editedExplanation: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '審核參數錯誤');

    const { questionId, decision, editedStem, editedAnswer, editedExplanation } = parsed.data;
    const question = await prisma.question.findFirst({ where: { id: questionId, bankId: bank.id } });
    if (!question) return fail(req, res, 404, 'NOT_FOUND', '找不到候選題目');

    await prisma.$transaction(async (tx) => {
      await tx.question.update({
        where: { id: questionId },
        data: {
          reviewStatus: decision,
          ...(editedStem ? { stem: editedStem.trim() } : {}),
        },
      });
      if (editedAnswer) {
        await tx.questionAnswer.upsert({
          where: { questionId },
          update: { correctAnswer: editedAnswer.trim() },
          create: { questionId, correctAnswer: editedAnswer.trim() },
        });
      }
      if (editedExplanation) {
        await tx.questionExplanation.upsert({
          where: { questionId },
          update: { explanation: editedExplanation.trim() },
          create: { questionId, explanation: editedExplanation.trim() },
        });
      }
    });

    return ok(req, res, { questionId, reviewStatus: decision });
  } catch (err) {
    return next(err);
  }
});

questionBanksRoutes.post('/:id/share', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const bank = await prisma.questionBank.findUnique({ where: { id: req.params.id } });
    if (!bank) return fail(req, res, 404, 'NOT_FOUND', '找不到題庫');
    if (bank.ownerId !== req.auth!.profileId) return fail(req, res, 403, 'FORBIDDEN', '無權限');

    const permission = req.body?.permission === 'EDIT' ? 'EDIT' : 'VIEW';
    const token = randomToken(16);
    const updated = await prisma.questionBank.update({
      where: { id: bank.id },
      data: { shareToken: token, sharePermission: permission },
    });
    return ok(req, res, { shareToken: updated.shareToken, sharePermission: updated.sharePermission });
  } catch (err) {
    return next(err);
  }
});

questionBanksRoutes.delete('/:id', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const bank = await prisma.questionBank.findUnique({ where: { id: req.params.id } });
    if (!bank) return fail(req, res, 404, 'NOT_FOUND', '找不到題庫');
    if (bank.ownerId !== req.auth!.profileId && req.auth!.role !== 'ADMIN') {
      return fail(req, res, 403, 'FORBIDDEN', '無權限刪除此題庫');
    }
    await prisma.questionBank.delete({ where: { id: bank.id } });
    return ok(req, res, { deleted: true });
  } catch (err) {
    return next(err);
  }
});
