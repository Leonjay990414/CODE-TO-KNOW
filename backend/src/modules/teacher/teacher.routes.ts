import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { ok, fail } from '../../middleware/error.js';
import { authenticate, requireRole, verifyCsrf, writeAuditLog } from '../../middleware/auth.js';
import { randomToken } from '../../utils/crypto.js';

export const teacherRoutes = Router();

// Student joins a classroom via invite code
teacherRoutes.post('/join', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) return fail(req, res, 400, 'VALIDATION_ERROR', '請輸入班級邀請碼');

    const invite = await prisma.classInvite.findUnique({
      where: { code },
      include: { classroom: true },
    });
    if (!invite || invite.expiresAt < new Date() || invite.usedCount >= invite.maxUses) {
      return fail(req, res, 400, 'INVALID_INVITE', '邀請碼無效、已過期或已達使用上限');
    }

    await prisma.$transaction([
      prisma.classMember.upsert({
        where: { classId_profileId: { classId: invite.classId, profileId: req.auth!.profileId } },
        update: {},
        create: { classId: invite.classId, profileId: req.auth!.profileId, role: 'STUDENT' },
      }),
      prisma.classInvite.update({
        where: { id: invite.id },
        data: { usedCount: { increment: 1 } },
      }),
    ]);

    return ok(req, res, { classroom: invite.classroom }, 200, '成功加入班級');
  } catch (err) {
    return next(err);
  }
});

teacherRoutes.get('/dashboard', authenticate, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const teacherId = req.auth!.profileId;
    const classes = await prisma.classroom.findMany({
      where: { teacherId },
      include: {
        _count: { select: { members: true, assignments: true, announcements: true } },
        invites: { where: { expiresAt: { gt: new Date() } }, take: 5 },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const totalStudents = classes.reduce((acc, c) => acc + c._count.members, 0);
    const totalAssignments = classes.reduce((acc, c) => acc + c._count.assignments, 0);

    return ok(req, res, {
      classCount: classes.length,
      totalStudents,
      totalAssignments,
      classes,
    });
  } catch (err) {
    return next(err);
  }
});

teacherRoutes.post('/classes', authenticate, requireRole('EDUCATOR', 'ADMIN'), verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(1).max(120),
      description: z.string().max(500).optional(),
      subject: z.string().min(1).max(80).default('綜合學科'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '班級資料格式錯誤');

    const classroom = await prisma.classroom.create({
      data: {
        teacherId: req.auth!.profileId,
        name: parsed.data.name.trim(),
        description: parsed.data.description?.trim() || null,
        subject: parsed.data.subject.trim(),
      },
    });

    await writeAuditLog({
      actorId: req.auth!.profileId,
      action: 'CLASS_CREATED',
      targetType: 'Classroom',
      targetId: classroom.id,
      ipAddress: req.ip,
    });

    return ok(req, res, { classroom }, 201);
  } catch (err) {
    return next(err);
  }
});

teacherRoutes.post('/classes/:id/invites', authenticate, requireRole('EDUCATOR', 'ADMIN'), verifyCsrf, async (req, res, next) => {
  try {
    const classroom = await prisma.classroom.findUnique({ where: { id: req.params.id } });
    if (!classroom || (classroom.teacherId !== req.auth!.profileId && req.auth!.role !== 'ADMIN')) {
      return fail(req, res, 403, 'FORBIDDEN', '無權限管理此班級邀請碼');
    }

    const code = `ZQ-${randomToken(3).toUpperCase()}`;
    const invite = await prisma.classInvite.create({
      data: {
        classId: classroom.id,
        code,
        maxUses: Number(req.body?.maxUses) || 50,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        createdById: req.auth!.profileId,
      },
    });
    return ok(req, res, { invite }, 201);
  } catch (err) {
    return next(err);
  }
});

teacherRoutes.post('/classes/:id/assignments', authenticate, requireRole('EDUCATOR', 'ADMIN'), verifyCsrf, async (req, res, next) => {
  try {
    const classroom = await prisma.classroom.findUnique({ where: { id: req.params.id } });
    if (!classroom || (classroom.teacherId !== req.auth!.profileId && req.auth!.role !== 'ADMIN')) {
      return fail(req, res, 403, 'FORBIDDEN', '無權限指派此班級作業');
    }

    const schema = z.object({
      title: z.string().min(1).max(160),
      description: z.string().max(1000).optional(),
      bankId: z.string().uuid().optional(),
      assignmentType: z.enum(['PRACTICE', 'EXAM']).default('PRACTICE'),
      dueAt: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '作業格式錯誤');

    const assignment = await prisma.assignment.create({
      data: {
        classId: classroom.id,
        teacherId: req.auth!.profileId,
        bankId: parsed.data.bankId || null,
        title: parsed.data.title.trim(),
        description: parsed.data.description?.trim() || null,
        assignmentType: parsed.data.assignmentType,
        dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
      },
    });

    await writeAuditLog({
      actorId: req.auth!.profileId,
      action: 'ASSIGNMENT_CREATED',
      targetType: 'Assignment',
      targetId: assignment.id,
      ipAddress: req.ip,
    });

    return ok(req, res, { assignment }, 201);
  } catch (err) {
    return next(err);
  }
});
