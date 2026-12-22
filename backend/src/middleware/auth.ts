import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma.js';
import { sha256 } from '../utils/crypto.js';
import { fail } from './error.js';

export const SESSION_COOKIE_NAME = 'zhiq_session';
export const CSRF_COOKIE_NAME = 'zhiq_csrf';

export async function resolveAuthSession(req: Request) {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!rawToken) return null;

  const tokenHash = sha256(rawToken);
  const session = await prisma.userSession.findUnique({
    where: { tokenHash },
    include: { profile: true },
  });

  if (!session || session.revokedAt || session.expiresAt < new Date() || !session.profile.isActive) {
    return null;
  }

  return {
    profileId: session.profile.id,
    email: session.profile.email,
    role: session.profile.role,
    educatorStatus: session.profile.educatorStatus,
    mustChangePassword: session.profile.mustChangePassword,
    sessionId: session.id,
    csrfToken: session.csrfToken,
  };
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const auth = await resolveAuthSession(req);
    if (!auth) {
      return fail(req, res, 401, 'UNAUTHENTICATED', '請先登入知趣 ZHIQ 帳號');
    }
    req.auth = auth;
    if (auth.mustChangePassword) {
      const cleanPath = req.originalUrl.split('?')[0].replace(/\/+$/, '');
      const allowedWhenMustChange = new Set([
        '/api/v1/auth/me',
        '/api/v1/auth/session',
        '/api/v1/auth/change-password',
        '/api/v1/auth/logout',
      ]);
      if (!allowedWhenMustChange.has(cleanPath)) {
        return fail(
          req,
          res,
          403,
          'PASSWORD_CHANGE_REQUIRED',
          '首次登入請先變更初始密碼後方可存取系統功能'
        );
      }
    }
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const auth = await resolveAuthSession(req);
    if (auth) req.auth = auth;
    return next();
  } catch {
    return next();
  }
}

export function requireRole(...roles: Array<'LEARNER' | 'EDUCATOR' | 'ADMIN'>) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) {
      return fail(req, res, 401, 'UNAUTHENTICATED', '請先登入');
    }
    if (!roles.includes(req.auth.role)) {
      return fail(req, res, 403, 'FORBIDDEN', '權限不足，無法存取此資源');
    }
    if (req.auth.role === 'EDUCATOR' && req.auth.educatorStatus !== 'APPROVED') {
      return fail(req, res, 403, 'EDUCATOR_NOT_APPROVED', '教育者資格尚待管理員審核通過');
    }
    return next();
  };
}

export function verifyCsrf(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.headers['x-csrf-token'] as string | undefined;
  if (req.auth) {
    if (!headerToken || !cookieToken || headerToken !== cookieToken || headerToken !== req.auth.csrfToken) {
      return fail(req, res, 403, 'CSRF_INVALID', 'CSRF 驗證失敗，請重新整理頁面');
    }
  }
  return next();
}

export async function writeAuditLog(params: {
  actorId?: string;
  action: string;
  targetType: string;
  targetId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId || null,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId || null,
        details: (params.details as any) || undefined,
        ipAddress: params.ipAddress || null,
      },
    });
  } catch {
    // non-blocking
  }
}
