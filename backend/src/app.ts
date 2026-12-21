import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { generalRateLimiter } from './middleware/rate-limiter.js';
import { csrfProtection } from './middleware/csrf.js';
import { getPublicMaintenanceStatus, maintenanceModeGuard } from './middleware/maintenance.js';
import { resolveRequestId } from './utils/security-events.js';
import { apmMetricsMiddleware } from './utils/apm-metrics.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { teacherRoutes } from './modules/teachers/teacher.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { classroomRoutes } from './modules/classrooms/classroom.routes.js';
import { questionRoutes, certificationRoutes } from './modules/questions/question.routes.js';
import { examRoutes } from './modules/exams/exam.routes.js';
import { wrongQuestionRoutes } from './modules/wrong-questions/wrongQuestion.routes.js';
import { studentRoutes } from './modules/students/student.routes.js';
import { announcementRoutes } from './modules/announcements/announcement.routes.js';
import { notificationRoutes, adminEmailRoutes } from './modules/notifications/notification.routes.js';
import { resourceRoutes } from './modules/resources/resource.routes.js';
import { pdfIntelligenceRoutes } from './modules/resources/pdf-intelligence.routes.js';
import { aiRoutes } from './modules/ai/ai.routes.js';
import { aiGatewayRoutes } from './modules/ai-gateway/ai-gateway.routes.js';
import { aiImageRoutes } from './modules/ai-image/ai-image.routes.js';
import { googleIntegrationRoutes } from './modules/google/google-integration.routes.js';
import { genericBankRoutes } from './modules/generic-banks/generic-bank.routes.js';
import { anonymousWorkspaceRoutes } from './modules/anonymous-workspace/anonymous-workspace.routes.js';
import { teacherExamRoutes } from './modules/teacher-exams/teacher-exam.routes.js';
import { syncRoutes } from './modules/sync/sync.routes.js';
import { publicStatsRoutes } from './modules/stats/stats.routes.js';
import { publicAnalyticsRoutes, adminAnalyticsRoutes } from './modules/analytics/analytics.routes.js';
import { prisma } from './config/database.js';
import { NotFoundError } from './utils/errors.js';

const DEV_LOCAL_LOOPBACK_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://[::1]:3000',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

/**
 * Resolve exact allowed CORS origins.
 * In development/test, include standard local loopback origins alongside CORS_ORIGIN.
 * In production, strictly permit only explicitly configured CORS_ORIGIN entries.
 */
export function resolveAllowedCorsOrigins(configuredOrigin: string, nodeEnv: string): string[] {
  const configured = configuredOrigin
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (nodeEnv === 'development' || nodeEnv === 'test') {
    return Array.from(new Set([...configured, ...DEV_LOCAL_LOOPBACK_ORIGINS]));
  }

  return Array.from(new Set(configured));
}

export function createApp(): Express {
  const app = express();

  // Behind Render / cloud reverse proxy, trust the first proxy hop so req.ip,
  // req.secure, and express-rate-limit v7 identify real client IPs accurately.
  if (env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  // Security headers
  app.use(
    helmet({
      // This API does not serve the frontend HTML.
      // Configure the frontend Content Security Policy at its hosting layer.
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );

  // CORS Configuration
  const allowedCorsOrigins = new Set(resolveAllowedCorsOrigins(env.CORS_ORIGIN, env.NODE_ENV));
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.trim().replace(/\/+$/, '');
        callback(null, allowedCorsOrigins.has(normalized));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-csrf-token', 'x-skip-csrf', 'x-file-name'],
      exposedHeaders: ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy'],
    })
  );

  // Body & Cookie Parsers
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser(env.SESSION_SECRET));

  // Global rate limiter + Request ID attribution + APM latency telemetry
  app.use((req, res, next) => {
    const rid = resolveRequestId(req);
    (req as any).requestId = rid;
    res.setHeader('x-request-id', rid);
    next();
  });
  app.use(apmMetricsMiddleware);
  app.use(generalRateLimiter);

  // Public health check with minimal information disclosure
  app.get('/api/health', async (_req: Request, res: Response) => {
    let dbStatus = 'disconnected';
    let dbLatencyMs: number | null = null;

    try {
      const start = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      dbLatencyMs = Date.now() - start;
      dbStatus = 'connected';
    } catch {
      console.error('[HEALTH CHECK] Database connectivity check failed.');
    }

    const isHealthy = dbStatus === 'connected';

    const rawCommit = (process.env.RENDER_GIT_COMMIT || process.env.GIT_COMMIT_SHA || '').trim();
    const shortCommit = rawCommit ? rawCommit.slice(0, 7) : null;

    return res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'healthy' : 'degraded',
      service: 'CODE TO KNOW API',
      commit: shortCommit,
      timestamp: new Date().toISOString(),
      database: {
        status: dbStatus,
        latencyMs: dbLatencyMs,
      },
    });
  });

  // Public platform status / maintenance check (never cached, always reachable)
  app.get('/api/system/status', async (_req: Request, res: Response) => {
    const maintenance = await getPublicMaintenanceStatus(true);
    return res.status(200).json({
      success: true,
      data: {
        maintenanceMode: maintenance.enabled,
        message: maintenance.message,
      },
    });
  });

  // Global CSRF Protection for mutating API routes
  // Automatically exempts safe methods (GET, HEAD, OPTIONS) and applies double-submit cookie checks
  app.use('/api', csrfProtection);
  app.use('/api', (req, res, next) => {
    void maintenanceModeGuard(req, res, next);
  });

  // Mount API modules
  app.use('/api/auth', authRoutes);
  app.use('/api/teachers', teacherRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/classrooms', classroomRoutes);
  app.use('/api/certifications', certificationRoutes);
  // Mount PDF intelligence routes ahead of /api/questions so GET /api/questions/:id/pdf-links resolves cleanly
  app.use('/api', pdfIntelligenceRoutes);
  app.use('/api/questions', questionRoutes);
  app.use('/api/exams', examRoutes);
  app.use('/api/wrong-questions', wrongQuestionRoutes);
  app.use('/api/student', studentRoutes);
  app.use('/api/announcements', announcementRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin/email', adminEmailRoutes);
  app.use('/api/admin/analytics', adminAnalyticsRoutes);
  app.use('/api/resources', resourceRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/ai-gateway', aiGatewayRoutes);
  app.use('/api/ai-image', aiImageRoutes);
  app.use('/api/integrations/google', googleIntegrationRoutes);
  app.use('/api/question-banks', genericBankRoutes);
  app.use('/api/anonymous-workspace', anonymousWorkspaceRoutes);
  app.use('/api/teacher', teacherExamRoutes);
  app.use('/api/sync', syncRoutes);
  app.use('/api/public/stats', publicStatsRoutes);
  app.use('/api/analytics', publicAnalyticsRoutes);

  // 404 Handler
  app.use((_req: Request, _res: Response, next) => {
    next(new NotFoundError('API endpoint not found.'));
  });

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
