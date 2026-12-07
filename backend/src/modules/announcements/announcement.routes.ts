import { Router } from 'express';
import { announcementController } from './announcement.controller.js';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';
import { ForbiddenError } from '../../utils/errors.js';
import {
  announcementIdParamSchema,
  createAnnouncementSchema,
  listAnnouncementsQuerySchema,
  recordGamePlaySessionSchema,
  updateAnnouncementSchema,
} from './announcement.schema.js';

const router = Router();

// Public sanitized game configuration read (from PostgreSQL GameConfigSetting)
router.get('/game-configs', (req, res, next) =>
  announcementController.getPublicGameConfigs(req, res, next)
);

// Record educational game play session telemetry to PostgreSQL GamePlaySession (guest or authenticated)
router.post(
  '/game-configs/sessions',
  optionalAuthenticate,
  (req, _res, next) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    if (body.userId !== undefined || body.id !== undefined) {
      return next(new ForbiddenError('安全防護：不得於請求內容指定 userId 或 id', 'FORBIDDEN_OWNER_FIELD'));
    }
    return next();
  },
  validateBody(recordGamePlaySessionSchema),
  (req, res, next) => announcementController.recordGameSession(req, res, next)
);

// Public / authenticated listing (non-admins strictly receive PUBLISHED announcements only)
router.get(
  '/',
  optionalAuthenticate,
  validateQuery(listAnnouncementsQuerySchema),
  (req, res, next) => announcementController.list(req, res, next)
);

// Admin-only management endpoints
router.post(
  '/',
  authenticate,
  requireRoles(['ADMIN']),
  rejectForgedOwnerFields(['authorId', 'id'], { resourceName: '平台公告' }),
  validateBody(createAnnouncementSchema),
  (req, res, next) => announcementController.create(req, res, next)
);

router.patch(
  '/:id',
  authenticate,
  requireRoles(['ADMIN']),
  rejectForgedOwnerFields(['authorId', 'id'], { resourceName: '平台公告' }),
  validateParams(announcementIdParamSchema),
  validateBody(updateAnnouncementSchema),
  (req, res, next) => announcementController.update(req, res, next)
);

router.delete(
  '/:id',
  authenticate,
  requireRoles(['ADMIN']),
  validateParams(announcementIdParamSchema),
  (req, res, next) => announcementController.remove(req, res, next)
);

export const announcementRoutes = router;
