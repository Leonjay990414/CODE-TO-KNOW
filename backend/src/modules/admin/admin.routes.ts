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
  batchImportQuestionsSchema,
  listTeachersQuerySchema,
  updateTeacherProfileSchema,
  createAdminClassSchema,
  updateAdminClassSchema,
  addClassMemberSchema,
  classMemberParamSchema,
  classAnnouncementBodySchema,
  classAssignmentBodySchema,
  classAssignmentParamSchema,
  htmlMaterialIdParamSchema,
  listHtmlMaterialsQuerySchema,
  createHtmlMaterialSchema,
  updateHtmlMaterialSchema,
  gameTypeParamSchema,
  updateGameConfigSchema,
  createBackupRecordSchema,
  createDeploymentLogSchema,
} from './admin.schema.js';
import {
  ListAdminExplanationsQuerySchema,
  QuestionKeyParamSchema,
  UpdateAdminExplanationBodySchema,
} from '../questions/question.schema.js';
import { updateAdminAiConfigSchema } from '../ai/ai.schema.js';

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

router.get(
  '/users/:id/legal-identity',
  requireRoles(['ADMIN']),
  validateParams(userIdParamSchema),
  (req, res, next) => adminController.getUserLegalIdentity(req, res, next)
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

router.patch(
  '/ai/config',
  requireRoles(['PLATFORM_ADMIN']),
  validateBody(updateAdminAiConfigSchema),
  (req, res, next) => adminController.updateAiConfig(req, res, next)
);

// System health, DB & Storage telemetry, Alerts, Security Events (ADMIN + SYSTEM_OPERATOR)
router.get(
  '/system/health',
  requireRoles(['ADMIN', 'SYSTEM_OPERATOR']),
  (req, res, next) => adminController.getSystemHealth(req, res, next)
);

router.get(
  '/cloud-status',
  requireRoles(['ADMIN', 'SYSTEM_OPERATOR']),
  (req, res, next) => adminController.getCloudStatus(req, res, next)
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
  '/questions/export',
  requireRoles(['ADMIN']),
  (req, res, next) => adminController.exportQuestions(req, res, next)
);

router.post(
  '/questions/import',
  requireRoles(['ADMIN']),
  validateBody(batchImportQuestionsSchema),
  (req, res, next) => adminController.importQuestionsBatch(req, res, next)
);

router.get(
  '/questions/:id/revisions',
  requireRoles(['ADMIN']),
  validateParams(questionIdParamSchema),
  (req, res, next) => adminController.getQuestionRevisions(req, res, next)
);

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

// Student detailed learning governance (ADMIN / PLATFORM_ADMIN only)
router.get(
  '/students/:id/detail',
  requireRoles(['ADMIN']),
  validateParams(userIdParamSchema),
  (req, res, next) => adminController.getStudentLearningDetail(req, res, next)
);

// Teacher governance (ADMIN / PLATFORM_ADMIN only)
router.get(
  '/teachers',
  requireRoles(['ADMIN']),
  validateQuery(listTeachersQuerySchema),
  (req, res, next) => adminController.listTeachers(req, res, next)
);

router.patch(
  '/teachers/:id',
  requireRoles(['ADMIN']),
  validateParams(userIdParamSchema),
  validateBody(updateTeacherProfileSchema),
  (req, res, next) => adminController.updateTeacherProfile(req, res, next)
);

// Classroom governance CRUD & member/announcement/assignment management (ADMIN / PLATFORM_ADMIN only)
router.post(
  '/classes',
  requireRoles(['ADMIN']),
  validateBody(createAdminClassSchema),
  (req, res, next) => adminController.createAdminClassroom(req, res, next)
);

router.patch(
  '/classes/:id',
  requireRoles(['ADMIN']),
  validateParams(classIdParamSchema),
  validateBody(updateAdminClassSchema),
  (req, res, next) => adminController.updateAdminClassroom(req, res, next)
);

router.post(
  '/classes/:id/members',
  requireRoles(['ADMIN']),
  validateParams(classIdParamSchema),
  validateBody(addClassMemberSchema),
  (req, res, next) => adminController.addClassroomMember(req, res, next)
);

router.delete(
  '/classes/:id/members/:studentId',
  requireRoles(['ADMIN']),
  validateParams(classMemberParamSchema),
  (req, res, next) => adminController.removeClassroomMember(req, res, next)
);

router.get(
  '/classes/:id/announcements',
  requireRoles(['ADMIN']),
  validateParams(classIdParamSchema),
  (req, res, next) => adminController.listClassroomAnnouncements(req, res, next)
);

router.post(
  '/classes/:id/announcements',
  requireRoles(['ADMIN']),
  validateParams(classIdParamSchema),
  validateBody(classAnnouncementBodySchema),
  (req, res, next) => adminController.createClassroomAnnouncement(req, res, next)
);

router.post(
  '/classes/:id/assignments',
  requireRoles(['ADMIN']),
  validateParams(classIdParamSchema),
  validateBody(classAssignmentBodySchema),
  (req, res, next) => adminController.createClassroomAssignment(req, res, next)
);

router.delete(
  '/classes/:id/assignments/:assignmentId',
  requireRoles(['ADMIN']),
  validateParams(classAssignmentParamSchema),
  (req, res, next) => adminController.deleteClassroomAssignment(req, res, next)
);

// HTML File Governance & Direct Isolated Links (ADMIN / PLATFORM_ADMIN only)
router.get(
  '/html-materials',
  requireRoles(['ADMIN']),
  validateQuery(listHtmlMaterialsQuerySchema),
  (req, res, next) => adminController.listHtmlMaterials(req, res, next)
);

router.get(
  '/html-materials/:id',
  requireRoles(['ADMIN']),
  validateParams(htmlMaterialIdParamSchema),
  (req, res, next) => adminController.getHtmlMaterialDetail(req, res, next)
);

router.post(
  '/html-materials',
  requireRoles(['ADMIN']),
  validateBody(createHtmlMaterialSchema),
  (req, res, next) => adminController.createHtmlMaterial(req, res, next)
);

router.patch(
  '/html-materials/:id',
  requireRoles(['ADMIN']),
  validateParams(htmlMaterialIdParamSchema),
  validateBody(updateHtmlMaterialSchema),
  (req, res, next) => adminController.updateHtmlMaterial(req, res, next)
);

router.delete(
  '/html-materials/:id',
  requireRoles(['ADMIN']),
  validateParams(htmlMaterialIdParamSchema),
  (req, res, next) => adminController.deleteHtmlMaterial(req, res, next)
);

// Game Configurations & Participation Telemetry (PostgreSQL backed, ADMIN / PLATFORM_ADMIN)
router.get(
  '/game-configs',
  requireRoles(['ADMIN']),
  (req, res, next) => adminController.listGameConfigs(req, res, next)
);

router.post(
  '/game-configs/reset',
  requireRoles(['ADMIN']),
  (req, res, next) => adminController.resetAllGameConfigs(req, res, next)
);

router.patch(
  '/game-configs/:gameType',
  requireRoles(['ADMIN']),
  validateParams(gameTypeParamSchema),
  validateBody(updateGameConfigSchema),
  (req, res, next) => adminController.updateGameConfig(req, res, next)
);

// System Backups Metadata & Deployment Tracking (ADMIN / SYSTEM_OPERATOR read; PLATFORM_ADMIN / SYSTEM_OPERATOR write)
router.get(
  '/system/backups',
  requireRoles(['ADMIN', 'SYSTEM_OPERATOR']),
  (req, res, next) => adminController.listBackupRecords(req, res, next)
);

router.post(
  '/system/backups',
  requireRoles(['PLATFORM_ADMIN', 'SYSTEM_OPERATOR']),
  validateBody(createBackupRecordSchema),
  (req, res, next) => adminController.createBackupRecord(req, res, next)
);

router.get(
  '/system/deployments',
  requireRoles(['ADMIN', 'SYSTEM_OPERATOR']),
  (req, res, next) => adminController.listDeploymentLogs(req, res, next)
);

router.post(
  '/system/deployments',
  requireRoles(['PLATFORM_ADMIN', 'SYSTEM_OPERATOR']),
  validateBody(createDeploymentLogSchema),
  (req, res, next) => adminController.createDeploymentLog(req, res, next)
);

// Generic QuestionBanks governance (real PostgreSQL QuestionBank table)
router.get(
  '/question-banks',
  requireRoles(['ADMIN']),
  async (_req, res, next) => {
    try {
      const { prisma } = await import('../../config/database.js');
      const banks = await prisma.questionBank.findMany({
        include: {
          owner: { select: { id: true, email: true, displayName: true } },
          _count: { select: { items: true, candidates: true } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 100,
      });
      res.json({ success: true, data: { banks } });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/question-banks/:bankId',
  requireRoles(['ADMIN']),
  async (req, res, next) => {
    try {
      const { prisma } = await import('../../config/database.js');
      const { logAuditEvent } = await import('../../utils/audit.js');
      const bankId = String(req.params.bankId);
      const existing = await prisma.questionBank.findUnique({ where: { id: bankId } });
      if (!existing) {
        return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: '找不到指定的題庫' } });
      }
      const patch: Record<string, unknown> = {};
      if (typeof req.body?.title === 'string' && req.body.title.trim()) patch.title = req.body.title.trim();
      if (typeof req.body?.description === 'string') patch.description = req.body.description.trim();
      if (typeof req.body?.isPublished === 'boolean') patch.isPublished = req.body.isPublished;
      const updated = await prisma.questionBank.update({
        where: { id: bankId },
        data: patch,
      });
      await logAuditEvent({
        userId: req.user?.id ?? null,
        action: 'ADMIN_QUESTION_BANK_UPDATED',
        details: { targetType: 'QuestionBank', targetId: bankId, ...patch },
      });
      res.json({ success: true, data: { bank: updated } });
    } catch (err) {
      next(err);
    }
  }
);

export const adminRoutes = router;
