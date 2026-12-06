import { Request, Response, NextFunction } from 'express';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import { recordSecurityEventSafely } from '../utils/security-events.js';

/**
 * 角色繼承擴展與最小權限原則 (RBAC Least-Privilege Hierarchy)：
 * 1. 'PLATFORM_ADMIN' 向下相容 'ADMIN' 權限（高階可代理一般管理端點）。
 * 2. 一般 'ADMIN' 絕不向上提權為 'PLATFORM_ADMIN'（不得擅自授權角色或改寫系統設定）。
 * 3. 'SYSTEM_OPERATOR' 與 'ADMIN' / 'PLATFORM_ADMIN' 嚴格職責分離 (SoD)，互不相容。
 */
export function expandCompatibleRoles(roles: string[]): string[] {
  const expanded = new Set(roles);
  if (roles.includes('PLATFORM_ADMIN')) {
    expanded.add('ADMIN');
  }
  return Array.from(expanded);
}

export function requireRoles(allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED'));
    }

    const effectiveUserRoles = expandCompatibleRoles(req.user.roles);
    const hasRole = effectiveUserRoles.some((role) => allowedRoles.includes(role));

    if (!hasRole) {
      void recordSecurityEventSafely({
        eventType: 'RBAC_FORBIDDEN',
        severity: 'WARNING',
        userId: req.user.id,
        email: req.user.email,
        req,
        details: { allowedRoles, actorRoles: req.user.roles },
      });
      return next(
        new ForbiddenError(
          `權限不足：需要具有 [${allowedRoles.join(', ')}] 權限才能存取此功能`,
          'INSUFFICIENT_PERMISSIONS'
        )
      );
    }

    return next();
  };
}
