import { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: {
        profileId: string;
        email: string;
        role: 'LEARNER' | 'EDUCATOR' | 'ADMIN';
        educatorStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
        mustChangePassword: boolean;
        sessionId: string;
        csrfToken: string;
      };
    }
  }
}

export function attachRequestId(req: Request, res: Response, next: NextFunction) {
  req.requestId = (req.headers['x-request-id'] as string) || crypto.randomUUID();
  res.setHeader('X-Request-Id', req.requestId);
  next();
}

export function ok<T>(req: Request, res: Response, data: T, status = 200, message = 'OK') {
  return res.status(status).json({
    success: true,
    data,
    error: null,
    message,
    requestId: req.requestId,
  });
}

export function fail(
  req: Request,
  res: Response,
  status: number,
  error: string,
  message: string
) {
  return res.status(status).json({
    success: false,
    data: null,
    error,
    message,
    requestId: req.requestId,
  });
}

export function globalErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  const status = (err as { status?: number })?.status || 500;
  const message =
    status < 500 && err instanceof Error ? err.message : '伺服器處理請求時發生錯誤，請稍後再試';
  if (status >= 500) {
    console.error(`[ZHIQ ERROR] requestId=${req.requestId}`, err instanceof Error ? err.message : err);
  }
  return res.status(status).json({
    success: false,
    data: null,
    error: status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR',
    message,
    requestId: req.requestId,
  });
}
