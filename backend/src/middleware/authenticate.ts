import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { hashToken } from '../utils/tokens.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

const PASSWORD_ROTATION_EXEMPT_PATHS = new Set([
  '/api/auth/me',
  '/api/auth/logout',
  '/api/auth/change-password',
  '/api/auth/csrf-token',
]);

function isPasswordRotationExemptRequest(req: Request): boolean {
  const fullPath = `${req.baseUrl || ''}${req.path || ''}`.replace(/\/+$/, '');
  return PASSWORD_ROTATION_EXEMPT_PATHS.has(fullPath);
}

export const SESSION_COOKIE_NAME = 'code_to_know_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const SESSION_RENEW_THRESHOLD_MS = 3.5 * 24 * 60 * 60 * 1000; // Sliding renewal when < 50% TTL left

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      sessionId?: string;
    }
  }
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];

    if (!rawToken || typeof rawToken !== 'string') {
      return next(new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED'));
    }

    const tokenHash = hashToken(rawToken);

    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            roles: {
              include: {
                role: true,
              },
            },
          },
        },
      },
    });

    if (!session) {
      return next(new UnauthorizedError('無效的登入 Session', 'INVALID_SESSION'));
    }

    if (session.revokedAt !== null) {
      return next(new UnauthorizedError('此登入階段已被登出或撤銷', 'SESSION_REVOKED'));
    }

    const now = Date.now();
    const expiresAtMs = new Date(session.expiresAt).getTime();
    if (now > expiresAtMs) {
      return next(new UnauthorizedError('登入已逾期，請重新登入', 'SESSION_EXPIRED'));
    }

    if (session.user.deletedAt !== null || session.user.status === 'SUSPENDED' || session.user.status === 'DISABLED') {
      return next(new UnauthorizedError('帳號已被停用或刪除', 'ACCOUNT_DISABLED'));
    }

    // Sliding session renewal: when < 50% TTL remains, extend expiresAt and refresh HttpOnly cookie
    if (expiresAtMs - now < SESSION_RENEW_THRESHOLD_MS) {
      const extendedExpiresAt = new Date(now + SESSION_TTL_MS);
      try {
        if (typeof (prisma.session as any)?.update === 'function') {
          await prisma.session.update({
            where: { id: session.id },
            data: { expiresAt: extendedExpiresAt },
          });
          res.cookie(SESSION_COOKIE_NAME, rawToken, {
            httpOnly: true,
            secure: env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none',
            sameSite: env.COOKIE_SAME_SITE,
            path: '/',
            expires: extendedExpiresAt,
            domain: env.COOKIE_DOMAIN || undefined,
          });
        }
      } catch {
        // Non-fatal: active session remains valid until original expiresAt
      }
    }

    const roleNames = session.user.roles.map((r) => r.role.name);
    const mustChangePassword = Boolean(
      (session.user as { mustChangePassword?: boolean }).mustChangePassword
    );

    req.user = {
      id: session.user.id,
      email: session.user.email,
      displayName: session.user.displayName,
      roles: roleNames,
    };
    req.sessionId = session.id;

    if (mustChangePassword && !isPasswordRotationExemptRequest(req)) {
      return next(
        new ForbiddenError(
          '首次登入或密碼重設後，請先變更密碼再繼續操作',
          'PASSWORD_CHANGE_REQUIRED'
        )
      );
    }

    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Optional authentication middleware: if session exists and is valid, attaches user; does not reject if absent.
 * Enforces the same account status guard (deleted/suspended/disabled) as `authenticate`.
 */
export async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction) {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string') {
    return next();
  }

  try {
    const tokenHash = hashToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            roles: {
              include: {
                role: true,
              },
            },
          },
        },
      },
    });

    const isAccountBlocked =
      !session?.user ||
      (session.user.deletedAt !== null && session.user.deletedAt !== undefined) ||
      session.user.status === 'SUSPENDED' ||
      session.user.status === 'DISABLED';

    if (
      session &&
      !session.revokedAt &&
      Date.now() <= new Date(session.expiresAt).getTime() &&
      !isAccountBlocked
    ) {
      req.user = {
        id: session.user.id,
        email: session.user.email,
        displayName: session.user.displayName,
        roles: session.user.roles.map((r) => r.role.name),
      };
      req.sessionId = session.id;
    }
  } catch {
    // Ignore errors for optional auth
  }

  return next();
}
