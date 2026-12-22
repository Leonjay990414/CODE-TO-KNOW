import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';

const usedTokens = new Map<string, number>();

export interface RecaptchaVerificationResult {
  verified: boolean;
  configured: boolean;
  score: number | null;
  action: string | null;
  hostname: string | null;
  reason?: string;
}

export async function verifyRecaptchaToken(
  token: string | undefined,
  expectedAction: string,
  remoteIp?: string
): Promise<RecaptchaVerificationResult> {
  if (!env.RECAPTCHA_SECRET_KEY) {
    if (env.NODE_ENV === 'production') {
      return {
        verified: false,
        configured: false,
        score: null,
        action: null,
        hostname: null,
        reason: 'RECAPTCHA_SECRET_KEY is not configured',
      };
    }
    return {
      verified: true,
      configured: false,
      score: null,
      action: expectedAction,
      hostname: 'localhost',
      reason: 'Development bypass (RECAPTCHA_SECRET_KEY not configured)',
    };
  }

  if (!token || typeof token !== 'string') {
    return {
      verified: false,
      configured: true,
      score: null,
      action: null,
      hostname: null,
      reason: 'Missing reCAPTCHA token',
    };
  }

  const now = Date.now();
  for (const [k, exp] of usedTokens.entries()) {
    if (exp < now) usedTokens.delete(k);
  }
  if (usedTokens.has(token)) {
    return {
      verified: false,
      configured: true,
      score: null,
      action: null,
      hostname: null,
      reason: 'reCAPTCHA token replay detected',
    };
  }

  const params = new URLSearchParams({
    secret: env.RECAPTCHA_SECRET_KEY,
    response: token,
  });
  if (remoteIp) params.set('remoteip', remoteIp);

  const resp = await fetch('https://www.google.com/recaptcha/api/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const data = (await resp.json()) as {
    success?: boolean;
    score?: number;
    action?: string;
    hostname?: string;
  };

  if (!data.success) {
    return {
      verified: false,
      configured: true,
      score: data.score ?? null,
      action: data.action ?? null,
      hostname: data.hostname ?? null,
      reason: 'Google reCAPTCHA rejected token',
    };
  }

  if (typeof data.score === 'number' && data.score < env.RECAPTCHA_MIN_SCORE) {
    return {
      verified: false,
      configured: true,
      score: data.score,
      action: data.action ?? null,
      hostname: data.hostname ?? null,
      reason: 'reCAPTCHA score below threshold',
    };
  }

  if (data.action && data.action !== expectedAction) {
    return {
      verified: false,
      configured: true,
      score: data.score ?? null,
      action: data.action,
      hostname: data.hostname ?? null,
      reason: 'reCAPTCHA action mismatch',
    };
  }

  usedTokens.set(token, now + 120_000);
  return {
    verified: true,
    configured: true,
    score: data.score ?? null,
    action: data.action ?? expectedAction,
    hostname: data.hostname ?? null,
  };
}

export function requireRecaptcha(expectedAction: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = (req.body?.recaptchaToken as string | undefined) || undefined;
      const result = await verifyRecaptchaToken(token, expectedAction, req.ip);
      if (!result.verified) {
        return res.status(403).json({
          success: false,
          error: 'RECAPTCHA_FAILED',
          message: result.reason || '人機驗證失敗',
          requestId: req.requestId,
        });
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
