import rateLimit, { type Options } from 'express-rate-limit';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';
import { recordSecurityEventSafely } from '../utils/security-events.js';

export function resolveGeneralRateLimitMax(nodeEnv: string): number {
  return nodeEnv === 'production' ? 120 : 1000;
}

export function createRateLimitHandler(
  limiterName: string,
  code: string,
  message: string
): Options['handler'] {
  return (req: Request, res: Response, _next: NextFunction, options) => {
    const retryHeader =
      typeof res.getHeader === 'function' ? Number(res.getHeader('Retry-After')) : NaN;
    const retryAfterSeconds =
      Number.isFinite(retryHeader) && retryHeader > 0
        ? Math.ceil(retryHeader)
        : typeof options?.windowMs === 'number' && options.windowMs > 0
          ? Math.ceil(options.windowMs / 1000)
          : undefined;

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
        ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
      },
    });
    res.status(options.statusCode || 429).json({
      success: false,
      error: {
        code,
        message,
        ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
      },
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
  max: resolveGeneralRateLimitMax(env.NODE_ENV), // 120/min in production, 1000/min in dev/test for StrictMode & local multi-tab bursts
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

export const sandboxPreviewRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: env.NODE_ENV === 'production' ? 20 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    'sandboxPreviewRateLimiter',
    'TOO_MANY_REQUESTS',
    '沙盒完整頁面預覽建立過於頻繁，請稍後再試'
  ),
  skip: () => env.NODE_ENV === 'test',
});

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.NODE_ENV === 'production' ? 20 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    'aiRateLimiter',
    'TOO_MANY_REQUESTS',
    'AI 學習助教請求過於頻繁，請於 1 分鐘後再試'
  ),
  skip: () => env.NODE_ENV === 'test',
});

export const otpIssueRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes per IP
  max: env.NODE_ENV === 'production' ? 12 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    'otpIssueRateLimiter',
    'OTP_IP_RATE_LIMIT_EXCEEDED',
    '此網路來源申請驗證碼次數過多，請稍後再試'
  ),
  skip: () => env.NODE_ENV === 'test',
});

export const oauthRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes per IP
  max: env.NODE_ENV === 'production' ? 30 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: createRateLimitHandler(
    'oauthRateLimiter',
    'OAUTH_RATE_LIMITED',
    'Google 第三方登入請求過於頻繁，請稍後再試'
  ),
  skip: () => env.NODE_ENV === 'test',
});
