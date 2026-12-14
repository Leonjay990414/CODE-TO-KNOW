import { Router, Request, Response, NextFunction } from 'express';
import { authController } from './auth.controller.js';
import { validateBody } from '../../middleware/validate.js';
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  resetPasswordWithCodeSchema,
  issueVerificationCodeSchema,
  verifyVerificationCodeSchema,
  updateProfileSchema,
  updateSensitiveProfileSchema,
  confirmEmailChangeSchema,
  changePasswordSchema,
} from './auth.schema.js';
import { authenticate, SESSION_COOKIE_NAME } from '../../middleware/authenticate.js';
import { prisma } from '../../config/database.js';
import { hashToken } from '../../utils/tokens.js';
import { authRateLimiter, emailResendRateLimiter } from '../../middleware/rate-limiter.js';

async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (rawToken && typeof rawToken === 'string') {
      const tokenHash = hashToken(rawToken);
      const session = await prisma.session.findUnique({
        where: { tokenHash },
        include: { user: { include: { roles: { include: { role: true } } } } },
      });
      if (session && !session.revokedAt && session.expiresAt > new Date() && session.user && !session.user.deletedAt) {
        req.sessionId = session.id;
        req.user = {
          id: session.user.id,
          email: session.user.email,
          displayName: session.user.displayName,
          roles: session.user.roles.map((r) => r.role.name),
        };
      }
    }
  } catch {
    // non-fatal for optional endpoints
  }
  next();
}

const router = Router();

// CSRF token provider
router.get('/csrf-token', (req, res) => authController.getCsrfToken(req, res));

// Public Auth endpoints
router.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  (req, res, next) => authController.register(req, res, next)
);

router.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  (req, res, next) => authController.login(req, res, next)
);

router.post(
  '/verify-email',
  authRateLimiter,
  validateBody(verifyEmailSchema),
  (req, res, next) => authController.verifyEmail(req, res, next)
);

router.post(
  '/forgot-password',
  authRateLimiter,
  validateBody(forgotPasswordSchema),
  (req, res, next) => authController.forgotPassword(req, res, next)
);

router.post(
  '/reset-password',
  authRateLimiter,
  validateBody(resetPasswordSchema),
  (req, res, next) => authController.resetPassword(req, res, next)
);

// Protected Auth endpoints
router.post('/logout', authenticate, (req, res, next) =>
  authController.logout(req, res, next)
);

router.get('/me', authenticate, (req, res, next) =>
  authController.getMe(req, res, next)
);

router.patch(
  '/profile',
  authenticate,
  validateBody(updateProfileSchema),
  (req, res, next) => authController.updateProfile(req, res, next)
);

router.post(
  '/resend-verification',
  authenticate,
  emailResendRateLimiter,
  (req, res, next) => authController.resendVerification(req, res, next)
);

router.post(
  '/change-password',
  authenticate,
  authRateLimiter,
  validateBody(changePasswordSchema),
  (req, res, next) => authController.changePassword(req, res, next)
);

router.post(
  '/verification-codes/issue',
  optionalAuthenticate,
  authRateLimiter,
  validateBody(issueVerificationCodeSchema),
  (req, res, next) => authController.issueVerificationCode(req, res, next)
);

router.post(
  '/verification-codes/verify',
  optionalAuthenticate,
  authRateLimiter,
  validateBody(verifyVerificationCodeSchema),
  (req, res, next) => authController.verifyVerificationCode(req, res, next)
);

router.post(
  '/reset-password-code',
  authRateLimiter,
  validateBody(resetPasswordWithCodeSchema),
  (req, res, next) => authController.resetPasswordWithCode(req, res, next)
);

router.patch(
  '/profile/sensitive',
  authenticate,
  authRateLimiter,
  validateBody(updateSensitiveProfileSchema),
  (req, res, next) => authController.updateSensitiveProfile(req, res, next)
);

router.post(
  '/change-email/confirm',
  authenticate,
  authRateLimiter,
  validateBody(confirmEmailChangeSchema),
  (req, res, next) => authController.confirmEmailChange(req, res, next)
);

export const authRoutes = router;
