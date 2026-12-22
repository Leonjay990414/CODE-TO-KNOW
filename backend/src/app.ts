import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env, getIntegrationStatus } from './config/env.js';
import { checkDatabaseHealth } from './config/prisma.js';
import { attachRequestId, globalErrorHandler, ok, fail } from './middleware/error.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { materialsRoutes } from './modules/materials/materials.routes.js';
import { questionBanksRoutes } from './modules/question-banks/question-banks.routes.js';
import { practiceRoutes } from './modules/practice/practice.routes.js';
import { aiRoutes } from './modules/ai/ai.routes.js';
import { knowledgeMapRoutes } from './modules/knowledge-map/knowledge-map.routes.js';
import { learningRoutes } from './modules/learning/learning.routes.js';
import { teacherRoutes } from './modules/teacher/teacher.routes.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { notificationsRoutes } from './modules/notifications/notifications.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(attachRequestId);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '10mb' }));

  const limiter = rateLimit({
    windowMs: 60_000,
    max: env.NODE_ENV === 'production' ? 120 : 1000,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', limiter);

  app.get('/api/health/live', (req, res) => {
    return ok(req, res, {
      status: 'alive',
      service: '知趣 ZHIQ API',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/health/ready', async (req, res) => {
    const db = await checkDatabaseHealth();
    const integrations = getIntegrationStatus();
    return res.status(db.connected ? 200 : 503).json({
      success: db.connected,
      data: {
        ready: db.connected,
        database: db,
        integrations,
        timestamp: new Date().toISOString(),
      },
      error: db.connected ? null : 'DATABASE_UNAVAILABLE',
      message: db.connected ? 'OK' : '資料庫連線失敗',
      requestId: req.requestId,
    });
  });

  app.get('/api/health', async (req, res) => {
    const db = await checkDatabaseHealth();
    return ok(req, res, {
      status: db.connected ? 'healthy' : 'degraded',
      service: '知趣 ZHIQ API',
      database: db,
    });
  });

  const v1 = express.Router();
  v1.use('/auth', authRoutes);
  v1.use('/materials', materialsRoutes);
  v1.use('/question-banks', questionBanksRoutes);
  v1.use('/practice', practiceRoutes);
  v1.use('/ai', aiRoutes);
  v1.use('/knowledge-map', knowledgeMapRoutes);
  v1.use('/learning', learningRoutes);
  v1.use('/teacher', teacherRoutes);
  v1.use('/admin', adminRoutes);
  v1.use('/notifications', notificationsRoutes);

  app.use('/api/v1', v1);

  app.use((req, res) => {
    return fail(req, res, 404, 'NOT_FOUND', `找不到路徑 ${req.originalUrl}`);
  });

  app.use(globalErrorHandler);
  return app;
}

export const app = createApp();
