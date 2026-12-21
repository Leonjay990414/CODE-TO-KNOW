import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findManyMock } = vi.hoisted(() => ({
  findManyMock: vi.fn(),
}));

vi.mock('../src/config/database.js', () => ({
  prisma: {
    questionExplanationRecord: {
      findMany: findManyMock,
    },
  },
  verifyDatabaseConnectionWithRetry: vi.fn().mockResolvedValue({ connected: true, attempts: 1 }),
}));

vi.mock('../src/middleware/authenticate.js', () => ({
  authenticate: (req: any, res: any, next: any) => {
    const roleHeader = req.headers['x-test-role'];
    if (!roleHeader) {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHENTICATED' } });
    }
    req.user = {
      id: 'user-test-1',
      email: 'test@codetoknow.edu',
      roles: String(roleHeader).split(','),
    };
    return next();
  },
}));

vi.mock('../src/middleware/rbac.js', () => ({
  requireRoles: (allowed: string[]) => (req: any, res: any, next: any) => {
    const roles: string[] = req.user?.roles || [];
    if (roles.some((r) => allowed.includes(r) || r === 'PLATFORM_ADMIN')) {
      return next();
    }
    return res.status(403).json({ success: false, error: { code: 'FORBIDDEN' } });
  },
}));

import { adminRoutes } from '../src/modules/admin/admin.routes.js';
import { errorHandler } from '../src/middleware/error-handler.js';

function createApp() {
  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/admin', adminRoutes);
  app.use(errorHandler);
  return app;
}

describe('GET /api/admin/question-explanations', () => {
  beforeEach(() => {
    findManyMock.mockReset();
  });

  it('allows ADMIN to retrieve PostgreSQL explanation records', async () => {
    findManyMock.mockResolvedValueOnce([
      {
        id: 'exp-1',
        questionKey: 'q-key-1',
        officialNumber: 1,
        officialSection: '01',
        conceptTag: '資料結構',
        examPoint: '堆疊 LIFO 特性',
        correctAnalysis: '堆疊為後進先出結構',
        distractorAnalysisJson: [],
        practicalApplication: '函式呼叫堆疊',
        memoryTip: 'Last In First Out',
        relatedConceptsJson: ['Queue'],
        status: 'VERIFIED',
        version: 1,
        updatedAt: new Date('2026-12-21T00:00:00.000Z'),
      },
    ]);

    const res = await request(createApp())
      .get('/api/admin/question-explanations?limit=5')
      .set('x-test-role', 'ADMIN');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].questionId).toBe('q-key-1');
    expect(res.body.data.summary.total).toBe(1);
  });

  it('denies STUDENT access with 403 FORBIDDEN', async () => {
    const res = await request(createApp())
      .get('/api/admin/question-explanations?limit=5')
      .set('x-test-role', 'STUDENT');

    expect(res.status).toBe(403);
    expect(['FORBIDDEN', 'INSUFFICIENT_PERMISSIONS']).toContain(res.body.error.code);
  });

  it('rejects unauthenticated requests with 401 UNAUTHENTICATED', async () => {
    const res = await request(createApp()).get('/api/admin/question-explanations?limit=5');

    expect(res.status).toBe(401);
  });

  it('returns empty collection cleanly when PostgreSQL has 0 records', async () => {
    findManyMock.mockResolvedValueOnce([]);

    const res = await request(createApp())
      .get('/api/admin/question-explanations?limit=5')
      .set('x-test-role', 'ADMIN');

    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([]);
    expect(res.body.data.summary.total).toBe(0);
    expect(res.body.data.pagination.total).toBe(0);
  });

  it('propagates database errors with 500 instead of masking with empty array', async () => {
    findManyMock.mockRejectedValueOnce(new Error('DB connection lost'));

    const res = await request(createApp())
      .get('/api/admin/question-explanations?limit=5')
      .set('x-test-role', 'ADMIN');

    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
  });

  it('validates limit query parameter bounds (1..50)', async () => {
    const resTooHigh = await request(createApp())
      .get('/api/admin/question-explanations?limit=999')
      .set('x-test-role', 'ADMIN');
    expect(resTooHigh.status).toBe(400);

    const resZero = await request(createApp())
      .get('/api/admin/question-explanations?limit=0')
      .set('x-test-role', 'ADMIN');
    expect(resZero.status).toBe(400);
  });
});
