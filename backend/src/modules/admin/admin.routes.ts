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
  dashboardQuerySchema,
  listStudentsQuerySchema,
  listClassroomsQuerySchema,
  classIdParamSchema,
  listSystemAlertsQuerySchema,
  alertIdParamSchema,
  updateSystemAlertSchema,
  listSecurityEventsQuerySchema,
  settingKeyParamSchema,
  updateSystemSettingSchema,
} from './admin.schema.js';
import {
  ListAdminExplanationsQuerySchema,
  QuestionKeyParamSchema,
  UpdateAdminExplanationBodySchema,
} from '../questions/question.schema.js';

const router = Router();

// All admin routes require authentication; fine-grained RBAC enforced per route below.
router.use(authenticate);

// Teacher application management (ADMIN / PLATFORM_ADMIN only; SYSTEM_OPERATOR forbidden)
router.get(
  '/teacher-applications',
  requireRoles(['ADMIN']),
  validateQuery(listApplicationsQuerySchema),
  (req, res, next) => adminController.listTeacherApplications(req, res, next)
);

router.post(
  '/teacher-applications/documents/purge-expired',
  requireRoles(['ADMIN']),
  (req, res, next) => adminController.purgeExpiredTeacherDocuments(req, res, next)
);

router.get(
  '/teacher-applications/:id',
  requireRoles(['ADMIN']),
  validateParams(applicationIdParamSchema),
  (req, res, next) => adminController.getTeacherApplicationDetail(req, res, next)
);

router.post(
  '/teacher-applications/:id/approve',
  requireRoles(['ADMIN']),
  validateParams(applicationIdParamSchema),
  validateBody(reviewApplicationSchema),
  (req, res, next) => adminController.approveTeacherApplication(req, res, next)
);

router.post(
  '/teacher-applications/:id/request-revision',
  requireRoles(['ADMIN']),
  validateParams(applicationIdParamSchema),
  validateBody(requestRevisionSchema),
  (req, res, next) => adminController.requestTeacherApplicationRevision(req, res, next)
);

router.post(
  '/teacher-applications/:id/reject',
  requireRoles(['ADMIN']),
  validateParams(applicationIdParamSchema),
  validateBody(rejectApplicationSchema),
  (req, res, next) => adminController.rejectTeacherApplication(req, res, next)
);

router.get(
  '/teacher-applications/:id/documents/:docId/view',
  requireRoles(['ADMIN']),
  validateParams(applicationDocumentParamSchema),
  (req, res, next) => adminController.getTeacherDocumentViewUrl(req, res, next)
);

// Platform overview & full dashboard telemetry
router.get(
  '/overview',
  requireRoles(['ADMIN']),
  (req, res, next) => adminController.getPlatformOverview(req, res, next)
);

router.get(
  '/dashboard',
  requireRoles(['ADMIN']),
  validateQuery(dashboardQuerySchema),
  (req, res, next) => adminController.getDashboardMetrics(req, res, next)
);

// User, student & role governance
router.get(
  '/users',
  requireRoles(['ADMIN']),
  validateQuery(listUsersQuerySchema),
  (req, res, next) => adminController.listUsers(req, res, next)
);

router.get(
  '/users/:id',
  requireRoles(['ADMIN']),
  validateParams(userIdParamSchema),
  (req, res, next) => adminController.getUserDetail(req, res, next)
);

router.patch(
  '/users/:id/status',
  requireRoles(['ADMIN']),
  validateParams(userIdParamSchema),
  validateBody(updateUserStatusSchema),
  (req, res, next) => adminController.updateUserStatus(req, res, next)
);

router.patch(
  '/users/:id/role',
  requireRoles(['PLATFORM_ADMIN']),
  validateParams(userIdParamSchema),
  validateBody(updateUserRoleSchema),
  (req, res, next) => adminController.updateUserRole(req, res, next)
);

router.get(
  '/roles',
  requireRoles(['PLATFORM_ADMIN']),
  (req, res, next) => adminController.listRolesMatrix(req, res, next)
);

router.get(
  '/students',
  requireRoles(['ADMIN']),
  validateQuery(listStudentsQuerySchema),
  (req, res, next) => adminController.listStudents(req, res, next)
);

router.get(
  '/classes',
  requireRoles(['ADMIN']),
  validateQuery(listClassroomsQuerySchema),
  (req, res, next) => adminController.listClassrooms(req, res, next)
);

router.get(
  '/classes/:id',
  requireRoles(['ADMIN']),
  validateParams(classIdParamSchema),
  (req, res, next) => adminController.getClassroomDetail(req, res, next)
);

router.get(
  '/learning-analytics',
  requireRoles(['ADMIN']),
  (req, res, next) => adminController.getLearningAnalytics(req, res, next)
);

router.get(
  '/ai-status',
  requireRoles(['ADMIN', 'SYSTEM_OPERATOR']),
  (req, res, next) => adminController.getAiServiceGovernance(req, res, next)
);

// System health, DB & Storage telemetry, Alerts, Security Events (ADMIN + SYSTEM_OPERATOR)
router.get(
  '/system/health',
  requireRoles(['ADMIN', 'SYSTEM_OPERATOR']),
  (req, res, next) => adminController.getSystemHealth(req, res, next)
);

router.get(
  '/system/alerts',
  requireRoles(['ADMIN', 'SYSTEM_OPERATOR']),
  validateQuery(listSystemAlertsQuerySchema),
  (req, res, next) => adminController.listSystemAlerts(req, res, next)
);

router.patch(
  '/system/alerts/:id',
  requireRoles(['ADMIN', 'SYSTEM_OPERATOR']),
  validateParams(alertIdParamSchema),
  validateBody(updateSystemAlertSchema),
  (req, res, next) => adminController.updateSystemAlertStatus(req, res, next)
);

router.get(
  '/security-events',
  requireRoles(['ADMIN', 'SYSTEM_OPERATOR']),
  validateQuery(listSecurityEventsQuerySchema),
  (req, res, next) => adminController.listSecurityEvents(req, res, next)
);

// Security audit logs (strictly ADMIN / PLATFORM_ADMIN)
router.get(
  '/audit-logs',
  requireRoles(['ADMIN']),
  validateQuery(listAuditLogsQuerySchema),
  (req, res, next) => adminController.listAuditLogs(req, res, next)
);

// Governance settings (PLATFORM_ADMIN write; ADMIN read)
router.get(
  '/settings',
  requireRoles(['ADMIN']),
  (req, res, next) => adminController.getSystemSettings(req, res, next)
);

router.patch(
  '/settings/:key',
  requireRoles(['PLATFORM_ADMIN']),
  validateParams(settingKeyParamSchema),
  validateBody(updateSystemSettingSchema),
  (req, res, next) => adminController.updateSystemSetting(req, res, next)
);

// Question bank management (Real PostgreSQL API, ADMIN only)
router.get(
  '/questions',
  requireRoles(['ADMIN']),
  validateQuery(listAdminQuestionsQuerySchema),
  (req, res, next) => adminController.listQuestions(req, res, next)
);

router.post(
  '/questions',
  requireRoles(['ADMIN']),
  validateBody(createAdminQuestionSchema),
  (req, res, next) => adminController.createQuestion(req, res, next)
);

router.patch(
  '/questions/:id',
  requireRoles(['ADMIN']),
  validateParams(questionIdParamSchema),
  validateBody(updateAdminQuestionSchema),
  (req, res, next) => adminController.updateQuestion(req, res, next)
);

router.delete(
  '/questions/:id',
  requireRoles(['ADMIN']),
  validateParams(questionIdParamSchema),
  (req, res, next) => adminController.archiveQuestion(req, res, next)
);

// Deep pedagogical explanations governance (605 official questions, ADMIN only)
router.get(
  '/question-explanations',
  requireRoles(['ADMIN']),
  validateQuery(ListAdminExplanationsQuerySchema),
  (req, res, next) => adminController.listQuestionExplanations(req, res, next)
);

router.patch(
  '/question-explanations/:questionKey',
  requireRoles(['ADMIN']),
  validateParams(QuestionKeyParamSchema),
  validateBody(UpdateAdminExplanationBodySchema),
  (req, res, next) => adminController.updateQuestionExplanation(req, res, next)
);

router.post(
  '/question-explanations/:questionKey/regenerate-draft',
  requireRoles(['ADMIN']),
  validateParams(QuestionKeyParamSchema),
  (req, res, next) => adminController.regenerateQuestionExplanationDraft(req, res, next)
);

// Practical tasks & steps management (Real PostgreSQL API, ADMIN only)
router.get(
  '/practicals',
  requireRoles(['ADMIN']),
  (req, res, next) => adminController.listPracticals(req, res, next)
);

router.patch(
  '/practicals/steps/:stepId',
  requireRoles(['ADMIN']),
  validateParams(practicalStepIdParamSchema),
  validateBody(updateAdminPracticalStepSchema),
  (req, res, next) => adminController.updatePracticalStep(req, res, next)
);

router.patch(
  '/practicals/:id',
  requireRoles(['ADMIN']),
  validateParams(practicalTaskIdParamSchema),
  validateBody(updateAdminPracticalTaskSchema),
  (req, res, next) => adminController.updatePracticalTask(req, res, next)
);

export const adminRoutes = router;
