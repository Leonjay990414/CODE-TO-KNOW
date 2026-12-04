import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'production' ? 10 : 500, // Limit each IP to 10 in production, relaxed in dev/test
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: '嘗試次數過多，為維護帳號安全，請於 15 分鐘後再試',
    },
  },
  skip: () => env.NODE_ENV === 'test',
});

export const generalRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.NODE_ENV === 'test' ? 1000 : 120, // 120 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: '伺服器流量限制，請稍後再試',
    },
  },
  skip: () => env.NODE_ENV === 'test',
});

export const emailResendRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute cooldown window per IP
  max: env.NODE_ENV === 'production' ? 3 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'EMAIL_RESEND_COOLDOWN',
      message: '驗證信發送過於頻繁，請於 60 秒後再試',
    },
  },
  skip: () => env.NODE_ENV === 'test',
});

export const adminEmailTestRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.NODE_ENV === 'production' ? 5 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: '管理員測試寄信頻率過高，請於 1 分鐘後再試',
    },
  },
  skip: () => env.NODE_ENV === 'test',
});

export const teacherDocumentUploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'production' ? 10 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: '證明文件上傳次數過於頻繁，請於 15 分鐘後再試',
    },
  },
  skip: () => env.NODE_ENV === 'test',
});
