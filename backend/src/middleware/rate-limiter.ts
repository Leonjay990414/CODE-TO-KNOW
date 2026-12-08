import rateLimit, { type Options } from 'express-rate-limit';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { recordSecurityEventSafely } from '../utils/security-events.js';

export function createRateLimitHandler(
  limiterName: string,
  code: string,
  message: string
): Options['handler'] {
  return (req: Request, res: Response, _next: NextFunction, options) => {
    void recordSecurityEventSafely({
      eventType: 'RATE_LIMITED',
      severity: 'WARNING',
      userId: (req as any).user?.id || null,
      email: (req as any).user?.email || null,
      req,
      details: {
        limiter: limiterName,
        code,
        statusCode: options.statusCode || 429,
      },
    });
    res.status(options.statusCode || 429).json({
      success: false,
      error: { code, message },
    });
  };
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'production' ? 10 : 500, // Limit each IP to 10 in production, relaxed in dev/test
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    'authRateLimiter',
    'TOO_MANY_REQUESTS',
    '嘗試次數過多，為維護帳號安全，請於 15 分鐘後再試'
  ),
  skip: () => env.NODE_ENV === 'test',
});

export const generalRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.NODE_ENV === 'test' ? 1000 : 120, // 120 API requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    'generalRateLimiter',
    'TOO_MANY_REQUESTS',
    '伺服器流量限制，請稍後再試'
  ),
  skip: (req) =>
    env.NODE_ENV === 'test' ||
    ((req.method === 'GET' || req.method === 'HEAD') &&
      (req.path.startsWith('/api/resources/preview/') ||
        req.path.startsWith('/api/resources/assets/') ||
        req.path === '/api/health')),
});

export const emailResendRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute cooldown window per IP
  max: env.NODE_ENV === 'production' ? 3 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    'emailResendRateLimiter',
    'EMAIL_RESEND_COOLDOWN',
    '驗證信發送過於頻繁，請於 60 秒後再試'
  ),
  skip: () => env.NODE_ENV === 'test',
});

export const adminEmailTestRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.NODE_ENV === 'production' ? 5 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    'adminEmailTestRateLimiter',
    'TOO_MANY_REQUESTS',
    '管理員測試寄信頻率過高，請於 1 分鐘後再試'
  ),
  skip: () => env.NODE_ENV === 'test',
});

export const teacherDocumentUploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'production' ? 10 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    'teacherDocumentUploadRateLimiter',
    'TOO_MANY_REQUESTS',
    '證明文件上傳次數過於頻繁，請於 15 分鐘後再試'
  ),
  skip: () => env.NODE_ENV === 'test',
});
