import { Request, Response, NextFunction } from 'express';
import { generateSecureToken, safeCompare } from '../utils/tokens.js';
import { ForbiddenError } from '../utils/errors.js';
import { env } from '../config/env.js';
import { recordSecurityEventSafely } from '../utils/security-events.js';

export const CSRF_COOKIE_NAME = 'XSRF-TOKEN';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export function setCsrfCookie(res: Response): string {
  const token = generateSecureToken(24);
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false, // Frontend JS reads this to send in x-csrf-token header
    secure: env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none',
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    domain: env.COOKIE_DOMAIN || undefined,
  });
  return token;
}

export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  // If already verified in this request pipeline (prevents duplicate execution), skip
  if ((req as any)._csrfVerified) {
    return next();
  }

  // If no CSRF cookie exists, set one automatically on response and store in res.locals
  if (!req.cookies?.[CSRF_COOKIE_NAME]) {
    const token = setCsrfCookie(res);
    res.locals.csrfToken = token;
  }

  // Safe HTTP methods do not mutate state
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  // Exempt paths strictly limited to the test environment.
  // In production (env.NODE_ENV === 'production'), this condition is always false,
  // preventing any unauthorized bypass via the x-skip-csrf header.
  if (env.NODE_ENV === 'test' && req.headers['x-skip-csrf'] === 'true') {
    (req as any)._csrfVerified = true;
    return next();
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = (req.headers[CSRF_HEADER_NAME] || req.headers['x-csrf-token']) as string | undefined;

  if (!cookieToken || !headerToken || !safeCompare(cookieToken, headerToken)) {
    void recordSecurityEventSafely({
      eventType: 'CSRF_FAILED',
      severity: 'WARNING',
      userId: req.user?.id || null,
      email: req.user?.email || null,
      req,
      details: { hasCookie: Boolean(cookieToken), hasHeader: Boolean(headerToken) },
    });
    return next(new ForbiddenError('無效或缺少 CSRF 防護憑證，請重新整理頁面後再試', 'CSRF_VALIDATION_FAILED'));
  }

  (req as any)._csrfVerified = true;
  return next();
}
