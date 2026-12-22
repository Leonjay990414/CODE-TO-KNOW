import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { getIntegrationStatus } from '../../config/env.js';
import { checkDatabaseHealth } from '../../config/prisma.js';
import { ok, fail } from '../../middleware/error.js';
import { authenticate, requireRole, verifyCsrf, writeAuditLog } from '../../middleware/auth.js';

export const adminRoutes = Router();

adminRoutes.use(authenticate, requireRole('ADMIN'));

adminRoutes.get('/dashboard', async (req, res, next) => {
  try {
    const [
      totalUsers,
      pendingEducators,
      approvedEducators,
      totalClasses,
      totalBanks,
      totalMaterials,
      totalAiLogs,
      dbHealth,
      recentAudits,
    ] = await Promise.all([
      prisma.profile.count(),
      prisma.profile.count({ where: { educatorStatus: 'PENDING' } }),
      prisma.profile.count({ where: { role: 'EDUCATOR', educatorStatus: 'APPROVED' } }),
      prisma.classroom.count(),
      prisma.questionBank.count(),
      prisma.learningMaterial.count(),
      prisma.aiUsageLog.count(),
      checkDatabaseHealth(),
      prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);

    return ok(req, res, {
      metrics: {
        totalUsers,
        pendingEducators,
        approvedEducators,
        totalClasses,
        totalBanks,
        totalMaterials,
        totalAiLogs,
      },
      database: dbHealth,
      integrations: getIntegrationStatus(),
      recentAudits,
    });
  } catch (err) {
    return next(err);
  }
});

adminRoutes.get('/users', async (req, res, next) => {
  try {
    const q = (req.query.q as string | undefined)?.trim();
    const users = await prisma.profile.findMany({
      where: q
        ? {
            OR: [
              { email: { contains: q, mode: 'insensitive' } },
              { nickname: { contains: q, mode: 'insensitive' } },
            ],
          }
        : undefined,
      select: {
        id: true,
        email: true,
        nickname: true,
        legalName: true,
        role: true,
        educatorStatus: true,
        emailVerifiedAt: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return ok(req, res, { users });
  } catch (err) {
    return next(err);
  }
});

adminRoutes.post('/educators/:id/review', verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      decision: z.enum(['APPROVED', 'REJECTED']),
      note: z.string().max(400).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '審核決策參數錯誤');

    const target = await prisma.profile.findUnique({ where: { id: req.params.id } });
    if (!target) return fail(req, res, 404, 'NOT_FOUND', '找不到會員');

    const updated = await prisma.profile.update({
      where: { id: target.id },
      data: {
        educatorStatus: parsed.data.decision,
        role: parsed.data.decision === 'APPROVED' ? 'EDUCATOR' : 'LEARNER',
      },
      select: { id: true, email: true, role: true, educatorStatus: true },
    });

    await prisma.notificationRecord.create({
      data: {
        profileId: target.id,
        type: 'EDUCATOR_REVIEW',
        title: parsed.data.decision === 'APPROVED' ? '教育者資格已核准' : '教育者申請未通過',
        body: parsed.data.note || '管理員已完成您的教育者身分審核。',
      },
    });

    await writeAuditLog({
      actorId: req.auth!.profileId,
      action: `EDUCATOR_${parsed.data.decision}`,
      targetType: 'Profile',
      targetId: target.id,
      details: { note: parsed.data.note },
      ipAddress: req.ip,
    });

    return ok(req, res, { user: updated });
  } catch (err) {
    return next(err);
  }
});

adminRoutes.get('/audit-logs', async (req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return ok(req, res, { logs });
  } catch (err) {
    return next(err);
  }
});
