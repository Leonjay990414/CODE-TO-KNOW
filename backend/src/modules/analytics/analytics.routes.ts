import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { BadRequestError } from '../../utils/errors.js';
import {
  analyticsEventSchema,
  consentSchema,
  getAdminAnalyticsSummary,
  getCookieCatalog,
  ingestAnalyticsEvent,
  purgeExpiredAnalytics,
  recordCookieConsent,
} from './analytics.service.js';

export const publicAnalyticsRoutes = Router();
export const adminAnalyticsRoutes = Router();

// GET /api/analytics/catalog - Public Cookie catalog & policy version metadata
publicAnalyticsRoutes.get('/catalog', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: getCookieCatalog(),
  });
});

// POST /api/analytics/consent - Persist or withdraw Cookie consent preferences
publicAnalyticsRoutes.post('/consent', optionalAuthenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = consentSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new BadRequestError('無效的 Cookie 同意設定格式', 'VALIDATION_ERROR', parsed.error.flatten()));
    }

    const record = await recordCookieConsent(parsed.data, req.user?.id ?? null);
    res.status(201).json({
      success: true,
      data: {
        id: record.id,
        consentVersion: record.consentVersion,
        essentialAccepted: record.essentialAccepted,
        analyticsAccepted: record.analyticsAccepted,
        preferenceAccepted: record.preferenceAccepted,
        learningInsightsAccepted: record.learningInsightsAccepted,
        status: record.status,
        updatedAt: record.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/analytics/events - Record privacy-preserving first-party usage event (requires consent)
publicAnalyticsRoutes.post('/events', optionalAuthenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = analyticsEventSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new BadRequestError('無效的分析事件格式', 'VALIDATION_ERROR', parsed.error.flatten()));
    }

    const result = await ingestAnalyticsEvent(parsed.data, req.user?.id ?? null);
    if (!result.accepted) {
      res.status(200).json({
        success: true,
        accepted: false,
        reason: result.reason,
        consentCategory: result.consentCategory,
      });
      return;
    }

    res.status(202).json({
      success: true,
      accepted: true,
      data: {
        id: result.id,
        consentCategory: result.consentCategory,
        retentionUntil: result.retentionUntil,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Admin RBAC-protected Analytics endpoints
adminAnalyticsRoutes.use(authenticate, requireRoles(['ADMIN']));

// GET /api/admin/analytics/summary?days=1|7|30
adminAnalyticsRoutes.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawDays = Number(req.query.days ?? 7);
    const days: 1 | 7 | 30 = rawDays === 1 ? 1 : rawDays === 30 ? 30 : 7;
    const summary = await getAdminAnalyticsSummary(days, req.user!.id);
    res.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    next(error);
  }
});

const purgeSchema = z.object({
  retentionDays: z.number().int().min(1).max(3650).optional(),
});

// POST /api/admin/analytics/retention/purge
adminAnalyticsRoutes.post('/retention/purge', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = purgeSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return next(new BadRequestError('保存期限天數必須介於 1 至 3650 天', 'VALIDATION_ERROR', parsed.error.flatten()));
    }

    const result = await purgeExpiredAnalytics(parsed.data.retentionDays, req.user!.id);
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});
