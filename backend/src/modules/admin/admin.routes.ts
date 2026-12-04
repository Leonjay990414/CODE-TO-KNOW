import { Router } from 'express';
import { adminController } from './admin.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import {
  reviewApplicationSchema,
  rejectApplicationSchema,
  requestRevisionSchema,
  listApplicationsQuerySchema,
  listAuditLogsQuerySchema,
  applicationIdParamSchema,
  applicationDocumentParamSchema,
  userIdParamSchema,
  listUsersQuerySchema,
  updateUserStatusSchema,
  updateUserRoleSchema,
  questionIdParamSchema,
  listAdminQuestionsQuerySchema,
  createAdminQuestionSchema,
  updateAdminQuestionSchema,
  practicalTaskIdParamSchema,
  practicalStepIdParamSchema,
  updateAdminPracticalTaskSchema,
  updateAdminPracticalStepSchema,
} from './admin.schema.js';

const router = Router();

// All admin endpoints require authentication and ADMIN role
router.use(authenticate, requireRoles(['ADMIN']));

// Teacher application management
router.get(
  '/teacher-applications',
  validateQuery(listApplicationsQuerySchema),
  (req, res, next) => adminController.listTeacherApplications(req, res, next)
);

router.post(
  '/teacher-applications/documents/purge-expired',
  (req, res, next) => adminController.purgeExpiredTeacherDocuments(req, res, next)
);

router.get(
  '/teacher-applications/:id',
  validateParams(applicationIdParamSchema),
  (req, res, next) => adminController.getTeacherApplicationDetail(req, res, next)
);

router.post(
  '/teacher-applications/:id/approve',
  validateParams(applicationIdParamSchema),
  validateBody(reviewApplicationSchema),
  (req, res, next) => adminController.approveTeacherApplication(req, res, next)
);

router.post(
  '/teacher-applications/:id/request-revision',
  validateParams(applicationIdParamSchema),
  validateBody(requestRevisionSchema),
  (req, res, next) => adminController.requestTeacherApplicationRevision(req, res, next)
);

router.post(
  '/teacher-applications/:id/reject',
  validateParams(applicationIdParamSchema),
  validateBody(rejectApplicationSchema),
  (req, res, next) => adminController.rejectTeacherApplication(req, res, next)
);

router.get(
  '/teacher-applications/:id/documents/:docId/view',
  validateParams(applicationDocumentParamSchema),
  (req, res, next) => adminController.getTeacherDocumentViewUrl(req, res, next)
);

// Platform overview statistics
router.get(
  '/overview',
  (req, res, next) => adminController.getPlatformOverview(req, res, next)
);

// User management
router.get(
  '/users',
  validateQuery(listUsersQuerySchema),
  (req, res, next) => adminController.listUsers(req, res, next)
);

router.patch(
  '/users/:id/status',
  validateParams(userIdParamSchema),
  validateBody(updateUserStatusSchema),
  (req, res, next) => adminController.updateUserStatus(req, res, next)
);

router.patch(
  '/users/:id/role',
  validateParams(userIdParamSchema),
  validateBody(updateUserRoleSchema),
  (req, res, next) => adminController.updateUserRole(req, res, next)
);

// Security audit logs
router.get(
  '/audit-logs',
  validateQuery(listAuditLogsQuerySchema),
  (req, res, next) => adminController.listAuditLogs(req, res, next)
);

// Question bank management (Real PostgreSQL API, ADMIN only)
router.get(
  '/questions',
  validateQuery(listAdminQuestionsQuerySchema),
  (req, res, next) => adminController.listQuestions(req, res, next)
);

router.post(
  '/questions',
  validateBody(createAdminQuestionSchema),
  (req, res, next) => adminController.createQuestion(req, res, next)
);

router.patch(
  '/questions/:id',
  validateParams(questionIdParamSchema),
  validateBody(updateAdminQuestionSchema),
  (req, res, next) => adminController.updateQuestion(req, res, next)
);

router.delete(
  '/questions/:id',
  validateParams(questionIdParamSchema),
  (req, res, next) => adminController.archiveQuestion(req, res, next)
);

// Practical tasks & steps management (Real PostgreSQL API, ADMIN only)
router.get(
  '/practicals',
  (req, res, next) => adminController.listPracticals(req, res, next)
);

router.patch(
  '/practicals/steps/:stepId',
  validateParams(practicalStepIdParamSchema),
  validateBody(updateAdminPracticalStepSchema),
  (req, res, next) => adminController.updatePracticalStep(req, res, next)
);

router.patch(
  '/practicals/:id',
  validateParams(practicalTaskIdParamSchema),
  validateBody(updateAdminPracticalTaskSchema),
  (req, res, next) => adminController.updatePracticalTask(req, res, next)
);

export const adminRoutes = router;
