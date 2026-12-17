import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service.js';
import { env } from '../../config/env.js';
import { SESSION_COOKIE_NAME } from '../../middleware/authenticate.js';
import { setCsrfCookie, CSRF_COOKIE_NAME } from '../../middleware/csrf.js';
import { UnauthorizedError } from '../../utils/errors.js';

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.register(
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      // Establish HttpOnly opaque session cookie immediately on registration
      if (result.sessionToken && result.expiresAt) {
        res.cookie(SESSION_COOKIE_NAME, result.sessionToken, {
          httpOnly: true,
          secure: env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none',
          sameSite: env.COOKIE_SAME_SITE,
          path: '/',
          expires: result.expiresAt,
          domain: env.COOKIE_DOMAIN || undefined,
        });
      }

      const csrfToken = setCsrfCookie(res);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

      const regMessage = '電子郵件驗證通過，帳號已建立並完成登入！';

      return res.status(201).json({
        success: true,
        data: {
          user: result.user,
          csrfToken,
          verificationEmailDispatched: Boolean(result.verificationEmailDispatched),
          emailVerified: Boolean(result.emailVerified),
          message: regMessage,
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      // Set httpOnly session cookie
      res.cookie(SESSION_COOKIE_NAME, result.sessionToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none',
        sameSite: env.COOKIE_SAME_SITE,
        path: '/',
        expires: result.expiresAt,
        domain: env.COOKIE_DOMAIN || undefined,
      });

      // Also refresh CSRF token cookie on login
      const csrfToken = setCsrfCookie(res);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

      return res.status(200).json({
        success: true,
        data: {
          user: result.user,
          csrfToken,
          message: '登入成功',
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      await authService.logout(
        req.sessionId,
        req.user?.id,
        req.ip,
        req.headers['user-agent']
      );

      // Clear session cookie
      res.clearCookie(SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none',
        sameSite: env.COOKIE_SAME_SITE,
        path: '/',
        domain: env.COOKIE_DOMAIN || undefined,
      });

      return res.status(200).json({
        success: true,
        data: {
          message: '已成功登出',
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: { code: 'UNAUTHENTICATED', message: '尚未登入' },
        });
      }

      const user = await authService.getCurrentUser(req.user.id);

      return res.status(200).json({
        success: true,
        data: { user },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getCsrfToken(req: Request, res: Response) {
    const csrfToken = res.locals.csrfToken || req.cookies?.[CSRF_COOKIE_NAME] || setCsrfCookie(res);
    return res.status(200).json({
      success: true,
      data: { csrfToken },
    });
  }

  async verifyEmail(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.verifyEmail(
        req.body.token,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async resendVerification(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED');
      }
      const result = await authService.resendVerificationEmail(
        req.user.id,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.requestPasswordReset(
        req.body.email,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.resetPassword(
        req.body,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED');
      }
      const result = await authService.updateProfile(req.user.id, req.body);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED');
      }
      const result = await authService.changePassword(
        req.user.id,
        req.sessionId,
        req.body,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async issueVerificationCode(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.issueVerificationCode({
        purpose: req.body.purpose,
        email: req.body.email,
        displayName: req.body.displayName,
        authenticatedUser: req.user
          ? { id: req.user.id, email: req.user.email, displayName: req.user.displayName }
          : undefined,
        ipAddress: req.ip,
      });
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async verifyVerificationCode(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.verifyVerificationCode({
        purpose: req.body.purpose,
        email: req.body.email,
        code: req.body.code,
        authenticatedUser: req.user ? { id: req.user.id, email: req.user.email } : undefined,
        ipAddress: req.ip,
      });
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async resetPasswordWithCode(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.resetPasswordWithCode(
        req.body,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async updateSensitiveProfile(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED');
      }
      const result = await authService.updateSensitiveProfile(req.user.id, req.body, req.ip);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async confirmEmailChange(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED');
      }
      const result = await authService.confirmEmailChange(
        req.user.id,
        req.body,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async getLegalIdentity(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED');
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      const data = await authService.getLegalIdentity(
        req.user.id,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async updateLegalIdentity(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED');
      }
      const data = await authService.updateLegalIdentity(
        req.user.id,
        req.body,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json({
        success: true,
        data,
        message: '真實身分資料已更新（此資料受隔離保護，不會對外公開）',
      });
    } catch (error) {
      return next(error);
    }
  }

  async listSessions(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED');
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      const sessions = await authService.listSessions(req.user.id, req.sessionId);
      return res.status(200).json({ success: true, data: { sessions } });
    } catch (error) {
      return next(error);
    }
  }

  async revokeSession(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED');
      }
      const sessionIdParam = String(req.params.sessionId || '');
      const data = await authService.revokeSessionById(
        req.user.id,
        sessionIdParam,
        req.sessionId,
        req.ip,
        req.headers['user-agent']
      );
      if (data.revokedCurrent) {
        res.clearCookie(SESSION_COOKIE_NAME, {
          httpOnly: true,
          secure: env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none',
          sameSite: env.COOKIE_SAME_SITE,
          path: '/',
          domain: env.COOKIE_DOMAIN || undefined,
        });
      }
      return res.status(200).json({
        success: true,
        data,
        message: data.revokedCurrent ? '已登出目前裝置階段' : '已成功撤銷指定裝置登入階段',
      });
    } catch (error) {
      return next(error);
    }
  }

  async logoutAll(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入，請先進行登入', 'UNAUTHENTICATED');
      }
      const includeCurrent = Boolean(req.body?.includeCurrent);
      const data = await authService.logoutAll(
        req.user.id,
        req.sessionId,
        includeCurrent,
        req.ip,
        req.headers['user-agent']
      );
      if (includeCurrent) {
        res.clearCookie(SESSION_COOKIE_NAME, {
          httpOnly: true,
          secure: env.NODE_ENV === 'production' || env.COOKIE_SAME_SITE === 'none',
          sameSite: env.COOKIE_SAME_SITE,
          path: '/',
          domain: env.COOKIE_DOMAIN || undefined,
        });
      }
      return res.status(200).json({
        success: true,
        data,
        message: includeCurrent
          ? '已登出所有裝置的登入階段'
          : '已登出其他所有裝置的登入階段，保留目前裝置連線',
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const authController = new AuthController();
