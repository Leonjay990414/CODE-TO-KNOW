import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { optionalAuthenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import { publicStatsService } from './stats.service.js';

const router = Router();

const telemetryBodySchema = z.object({
  visitorId: z.string().trim().max(128).optional(),
  path: z.string().trim().max(200).optional(),
});

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await publicStatsService.getPublicStats(req.query.range);
    res.setHeader('Cache-Control', 'public, max-age=10');
    res.json({
      success: true,
      data: stats,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/visit',
  optionalAuthenticate,
  validateBody(telemetryBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await publicStatsService.recordVisit({
        userId: req.user?.id,
        visitorId: req.body?.visitorId,
        path: req.body?.path,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/heartbeat',
  optionalAuthenticate,
  validateBody(telemetryBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await publicStatsService.recordHeartbeat({
        userId: req.user?.id,
        visitorId: req.body?.visitorId,
        path: req.body?.path,
        ipAddress: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }
);

export { router as publicStatsRoutes };
