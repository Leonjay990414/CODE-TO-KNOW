import { Router } from 'express';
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
  completeOnboardingProfileSchema,
  updateSensitiveProfileSchema,
  updateLegalIdentitySchema,
  logoutAllSchema,
  confirmEmailChangeSchema,
  changePasswordSchema,
  startGoogleLinkSchema,
  initializeFirstAdminSchema,
} from './auth.schema.js';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import {
  authRateLimiter,
  emailResendRateLimiter,
  otpIssueRateLimiter,
  oauthRateLimiter,
} from '../../middleware/rate-limiter.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';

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
  '/profile/onboarding',
  authenticate,
  authRateLimiter,
  validateBody(completeOnboardingProfileSchema),
  (req, res, next) => authController.completeOnboardingProfile(req, res, next)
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
  otpIssueRateLimiter,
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

router.get('/identity/legal', authenticate, (req, res, next) =>
  authController.getLegalIdentity(req, res, next)
);

router.patch(
  '/identity/legal',
  authenticate,
  authRateLimiter,
  rejectForgedOwnerFields(
    ['id', 'userId', 'legalNameVerifiedAt', 'legalNameSource', 'updatedByUserId'],
    { resourceName: '真實身分資料' }
  ),
  validateBody(updateLegalIdentitySchema),
  (req, res, next) => authController.updateLegalIdentity(req, res, next)
);

router.get('/sessions', authenticate, (req, res, next) =>
  authController.listSessions(req, res, next)
);

router.delete('/sessions/:sessionId', authenticate, (req, res, next) =>
  authController.revokeSession(req, res, next)
);

router.post(
  '/logout-all',
  authenticate,
  authRateLimiter,
  validateBody(logoutAllSchema),
  (req, res, next) => authController.logoutAll(req, res, next)
);

// Unified Authentication: Google OAuth 2.0 / OpenID Connect & Connected Identities
router.get('/google/status', (req, res) => authController.getGoogleStatus(req, res));

router.get('/google', oauthRateLimiter, (req, res, next) =>
  authController.startGoogleAuth(req, res, next)
);

router.get('/google/callback', oauthRateLimiter, optionalAuthenticate, (req, res) =>
  authController.handleGoogleCallback(req, res)
);

router.post(
  '/google/link',
  authenticate,
  oauthRateLimiter,
  validateBody(startGoogleLinkSchema),
  (req, res, next) => authController.startGoogleLink(req, res, next)
);

router.delete('/google/link', authenticate, oauthRateLimiter, (req, res, next) =>
  authController.unlinkGoogle(req, res, next)
);

router.get('/identities', authenticate, (req, res, next) =>
  authController.listIdentities(req, res, next)
);

// One-time, token-gated first admin initialization (never exposes secrets, blocked in Production)
router.get('/admin-bootstrap/status', (req, res, next) =>
  authController.getAdminBootstrapStatus(req, res, next)
);

router.post(
  '/admin-bootstrap/initialize',
  authRateLimiter,
  validateBody(initializeFirstAdminSchema),
  (req, res, next) => authController.initializeFirstAdmin(req, res, next)
);

export const authRoutes = router;
