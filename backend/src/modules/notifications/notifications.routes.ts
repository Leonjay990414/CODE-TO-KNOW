import { Router } from 'express';
import { prisma } from '../../config/prisma.js';
import { ok, fail } from '../../middleware/error.js';
import { authenticate, verifyCsrf } from '../../middleware/auth.js';

export const notificationsRoutes = Router();

notificationsRoutes.get('/', authenticate, async (req, res, next) => {
  try {
    const notifications = await prisma.notificationRecord.findMany({
      where: { profileId: req.auth!.profileId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return ok(req, res, { notifications });
  } catch (err) {
    return next(err);
  }
});

notificationsRoutes.post('/:id/read', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const n = await prisma.notificationRecord.findUnique({ where: { id: req.params.id } });
    if (!n || n.profileId !== req.auth!.profileId) {
      return fail(req, res, 403, 'FORBIDDEN', '無權限');
    }
    const updated = await prisma.notificationRecord.update({
      where: { id: n.id },
      data: { status: 'READ', readAt: new Date() },
    });
    return ok(req, res, { notification: updated });
  } catch (err) {
    return next(err);
  }
});
