import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { adminEmailTestRateLimiter } from '../../middleware/rate-limiter.js';
import { notificationController } from './notification.controller.js';
import {
  listUserNotificationsQuerySchema,
  updateNotificationPreferencesSchema,
  notificationIdParamSchema,
  adminDeliveryLogsQuerySchema,
  adminEmailStatusQuerySchema,
  adminTestSendSchema,
  adminTemplateCodeParamSchema,
  adminUpdateTemplateSchema,
  adminProcessQueueSchema,
} from './notification.schema.js';

// ==========================================
// User Notification Routes (/api/notifications)
// ==========================================
const userRouter = Router();

userRouter.use(authenticate);

userRouter.get(
  '/',
  validateQuery(listUserNotificationsQuerySchema),
  (req, res, next) => notificationController.listNotifications(req, res, next)
);

userRouter.get(
  '/history',
  validateQuery(listUserNotificationsQuerySchema),
  (req, res, next) => notificationController.listNotifications(req, res, next)
);

userRouter.get('/preferences', (req, res, next) =>
  notificationController.getPreferences(req, res, next)
);

userRouter.patch(
  '/preferences',
  validateBody(updateNotificationPreferencesSchema),
  (req, res, next) => notificationController.updatePreferences(req, res, next)
);

userRouter.post('/read-all', (req, res, next) =>
  notificationController.markAllRead(req, res, next)
);

userRouter.patch(
  '/:id/read',
  validateParams(notificationIdParamSchema),
  (req, res, next) => notificationController.markRead(req, res, next)
);

// ==========================================
// Admin Email Management Routes (/api/admin/email)
// ==========================================
const adminRouter = Router();

adminRouter.use(authenticate, requireRoles(['ADMIN']));

adminRouter.get(
  '/status',
  validateQuery(adminEmailStatusQuerySchema),
  (req, res, next) => notificationController.getAdminStatus(req, res, next)
);

adminRouter.get(
  '/logs',
  validateQuery(adminDeliveryLogsQuerySchema),
  (req, res, next) => notificationController.getAdminLogs(req, res, next)
);

adminRouter.get('/templates', (req, res, next) =>
  notificationController.listTemplates(req, res, next)
);

adminRouter.patch(
  '/templates/:code',
  validateParams(adminTemplateCodeParamSchema),
  validateBody(adminUpdateTemplateSchema),
  (req, res, next) => notificationController.updateTemplate(req, res, next)
);

adminRouter.post(
  '/test-send',
  adminEmailTestRateLimiter,
  validateBody(adminTestSendSchema),
  (req, res, next) => notificationController.sendTestEmail(req, res, next)
);

adminRouter.post(
  '/retry/:id',
  validateParams(notificationIdParamSchema),
  (req, res, next) => notificationController.retryNotification(req, res, next)
);

adminRouter.post(
  '/process-queue',
  validateBody(adminProcessQueueSchema),
  (req, res, next) => notificationController.processQueue(req, res, next)
);

export const notificationRoutes = userRouter;
export const adminEmailRoutes = adminRouter;
