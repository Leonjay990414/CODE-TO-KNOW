import express from 'express';
import request from 'supertest';
import { describe, it, expect, vi } from 'vitest';
import rateLimit from 'express-rate-limit';
import {
  resolveGeneralRateLimitMax,
  createRateLimitHandler,
} from '../src/middleware/rate-limiter.js';
import { prisma } from '../src/config/database.js';

describe('Rate Limiter Environment Isolation & 429 Enforcement', () => {
  it('relaxes generalRateLimiter threshold in development without reducing production protection', () => {
    expect(resolveGeneralRateLimitMax('development')).toBe(1000);
    expect(resolveGeneralRateLimitMax('test')).toBe(1000);
    expect(resolveGeneralRateLimitMax('production')).toBe(120);
  });

  it('includes retryAfterSeconds when Retry-After or windowMs is available and enforces 429 JSON contract', async () => {
    vi.spyOn(prisma.securityEvent as any, 'create').mockResolvedValue({ id: 'ev-rl-1' });

    const testApp = express();
    const limiter = rateLimit({
      windowMs: 60_000,
      max: 2,
      standardHeaders: true,
      legacyHeaders: false,
      handler: createRateLimitHandler(
        'authRateLimiter',
        'TOO_MANY_REQUESTS',
        '嘗試次數過多，為維護帳號安全，請於 15 分鐘後再試'
      ),
    });

    testApp.post('/api/auth/login', limiter, (_req, res) => {
      res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: '帳號或密碼錯誤' } });
    });

    const r1 = await request(testApp).post('/api/auth/login').send({});
    const r2 = await request(testApp).post('/api/auth/login').send({});
    const r3 = await request(testApp).post('/api/auth/login').send({});

    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
    expect(r3.status).toBe(429);
    expect(r3.body.success).toBe(false);
    expect(r3.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(r3.body.error.message).toBe('嘗試次數過多，為維護帳號安全，請於 15 分鐘後再試');
    expect(r3.body.error.retryAfterSeconds).toBeGreaterThan(0);
  });
});
