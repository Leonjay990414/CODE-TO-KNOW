import { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { optionalAuthenticate } from './authenticate.js';
import { hasAdminOverrideRole } from '../utils/ownership.js';

export interface MaintenanceStatusSnapshot {
  enabled: boolean;
  message: string;
}

const CACHE_TTL_MS = 3_000;
let cachedSnapshot: MaintenanceStatusSnapshot | null = null;
let cachedAt = 0;

export function invalidateMaintenanceCache(): void {
  cachedSnapshot = null;
  cachedAt = 0;
}

export async function getPublicMaintenanceStatus(bypassCache = false): Promise<MaintenanceStatusSnapshot> {
  const now = Date.now();
  if (!bypassCache && cachedSnapshot && now - cachedAt < CACHE_TTL_MS) {
    return cachedSnapshot;
  }

  try {
    const repo = (prisma as any)?.systemSetting;
    if (!repo || typeof repo.findUnique !== 'function') {
      return { enabled: false, message: '' };
    }

    const row = await repo.findUnique({ where: { key: 'maintenance_notice' } });
    const raw = row?.valueJson as { enabled?: unknown; message?: unknown } | null | undefined;
    const snapshot: MaintenanceStatusSnapshot = {
      enabled: Boolean(raw && raw.enabled === true),
      message: raw && typeof raw.message === 'string' ? raw.message.trim() : '',
    };
    cachedSnapshot = snapshot;
    cachedAt = now;
    return snapshot;
  } catch {
    const fallback = cachedSnapshot ?? { enabled: false, message: '' };
    cachedSnapshot = fallback;
    cachedAt = now;
    return fallback;
  }
}

function isMaintenanceExemptPath(req: Request): boolean {
  const path = req.path || '';
  if (req.method === 'OPTIONS') return true;
  return (
    path === '/health' ||
    path === '/system/status' ||
    path === '/auth/csrf-token' ||
    path === '/auth/google/status' ||
    path === '/auth/admin-bootstrap/status' ||
    path === '/auth/login' ||
    path === '/auth/logout' ||
    path === '/auth/me' ||
    path.startsWith('/admin') ||
    path.startsWith('/resources/preview/')
  );
}

/**
 * Enforces `SystemSetting` (`key = 'maintenance_notice'`) across API routes while
 * preserving health checks, authentication recovery, and admin/operator governance access.
 */
export async function maintenanceModeGuard(req: Request, res: Response, next: NextFunction) {
  if (isMaintenanceExemptPath(req)) {
    return next();
  }

  const status = await getPublicMaintenanceStatus();
  if (!status.enabled) {
    return next();
  }

  if (!req.user) {
    await new Promise<void>((resolve) => {
      optionalAuthenticate(req, res, () => resolve());
    });
  }

  const roles = req.user?.roles || [];
  if (hasAdminOverrideRole(roles) || roles.includes('SYSTEM_OPERATOR')) {
    return next();
  }

  return res.status(503).json({
    success: false,
    error: {
      code: 'PLATFORM_MAINTENANCE',
      message: status.message || '平台目前正進行系統維護作業，一般學習與測驗功能暫時停用，請稍後再試。',
    },
  });
}
