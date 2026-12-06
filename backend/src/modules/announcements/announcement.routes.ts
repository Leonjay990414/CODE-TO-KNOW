import { Router } from 'express';
import { announcementController } from './announcement.controller.js';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';
import {
  announcementIdParamSchema,
  createAnnouncementSchema,
  listAnnouncementsQuerySchema,
  updateAnnouncementSchema,
} from './announcement.schema.js';

const router = Router();

// Public sanitized game configuration read (from PostgreSQL SystemSetting)
router.get('/game-configs', (req, res, next) =>
  announcementController.getPublicGameConfigs(req, res, next)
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
