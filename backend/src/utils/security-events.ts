import crypto from 'node:crypto';
import type { Request } from 'express';
import { prisma } from '../config/database.js';
import { redactStringSecrets, sanitizeAuditValue } from './redaction.js';

export type SecurityEventType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'CSRF_FAILED'
  | 'RBAC_FORBIDDEN'
  | 'RBAC_PRIVILEGE_ESCALATION_BLOCKED'
  | 'RATE_LIMITED'
  | 'SESSION_ANOMALY'
  | 'SENSITIVE_ADMIN_ACTION'
  | 'VERIFICATION_CODE_ISSUED'
  | 'VERIFICATION_CODE_VERIFIED'
  | 'VERIFICATION_CODE_FAILED'
  | 'USER_REGISTERED_GOOGLE'
  | 'GOOGLE_LINK_INITIATED'
  | 'GOOGLE_IDENTITY_LINKED'
  | 'GOOGLE_IDENTITY_UNLINKED'
  | 'GOOGLE_AUTO_MERGE_BLOCKED'
  | 'GOOGLE_OAUTH_CANCELLED_OR_ERROR'
  | 'GOOGLE_TOKEN_EXCHANGE_FAILED'
  | 'OAUTH_STATE_MISMATCH';

export interface SecurityEventInput {
  eventType: SecurityEventType;
  severity?: 'INFO' | 'WARNING' | 'HIGH' | 'CRITICAL';
  userId?: string | null;
  email?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestPath?: string | null;
  requestMethod?: string | null;
  requestId?: string | null;
  req?: Request | null;
  details?: unknown;
}

export function maskEmailSafely(email?: string | null): string | null {
  if (!email || typeof email !== 'string') return null;
  const trimmed = email.trim().toLowerCase();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0) return '***';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export function resolveRequestId(req?: Request | null): string {
  const existing = (req as any)?.requestId;
  if (typeof existing === 'string' && existing) return existing;
  const hdr = req?.headers?.['x-request-id'];
  if (typeof hdr === 'string' && hdr.trim()) return hdr.trim().slice(0, 80);
  return crypto.randomUUID();
}

/**
 * Non-blocking best-effort writer into Append-Only SecurityEvent table.
 * Never persists plaintext passwords, cookies, full JWT/session tokens, or secrets.
 */
export async function recordSecurityEventSafely(input: SecurityEventInput): Promise<void> {
  try {
    if (typeof (prisma as any)?.securityEvent?.create !== 'function') {
      return;
    }

    const req = input.req || null;
    const rawIp =
      input.ipAddress ??
      (req
        ? (req.headers['x-forwarded-for'] as string)?.split(',')[0].trim() ||
          req.socket?.remoteAddress ||
          null
        : null);
    const rawUa = input.userAgent ?? (req ? req.headers['user-agent'] || null : null);
    const sanitizedDetails =
      input.details !== undefined ? (sanitizeAuditValue(input.details) as any) : null;

    await (prisma as any).securityEvent.create({
      data: {
        eventType: input.eventType,
        severity: input.severity || 'INFO',
        userId: input.userId || null,
        actorEmailMasked: maskEmailSafely(input.email),
        ipAddress: rawIp ? redactStringSecrets(rawIp).slice(0, 120) : null,
        userAgent: rawUa ? redactStringSecrets(rawUa).slice(0, 200) : null,
        requestPath: input.requestPath ?? (req ? req.originalUrl?.split('?')[0]?.slice(0, 200) : null),
        requestMethod: input.requestMethod ?? (req ? req.method : null),
        requestId: input.requestId ?? (req ? resolveRequestId(req) : null),
        detailsJson: sanitizedDetails,
      },
    });
  } catch {
    // Non-fatal in offline/test mode when DB is unavailable or unmigrated
  }
}
