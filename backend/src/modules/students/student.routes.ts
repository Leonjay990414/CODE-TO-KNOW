import express, { Router } from 'express';
import { studentController } from './student.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import {
  updateStudentProfileSchema,
  recordStudyTimeSchema,
  bookmarkQuestionParamSchema,
  upsertQuestionBookmarkSchema,
} from './student.schema.js';
import { examHistoryQuerySchema, examGrowthAnalyticsQuerySchema } from './examHistory.schema.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';

const router = Router();

const rawAvatarUploadParser = express.raw({
  type: ['image/png', 'image/jpeg', 'image/webp', 'application/octet-stream'],
  limit: '2500kb',
});

// Public read endpoints for avatar presets and immutable content-sandboxed avatar images
router.get('/avatars/presets', (req, res) => studentController.getAvatarPresets(req, res));
router.get('/avatar/file/:avatarKey', (req, res, next) => studentController.serveAvatarFile(req, res, next));

// All remaining student endpoints require authentication
router.use(authenticate);

// Secure binary avatar upload (MIME + Magic Bytes + size validated)
router.post('/avatar', rawAvatarUploadParser, (req, res, next) =>
  studentController.uploadAvatar(req, res, next)
);

// 1. Get comprehensive student learning dashboard & progress
router.get('/dashboard', (req, res, next) => studentController.getDashboard(req, res, next));

// 2. Update authorized student profile (cannot forge roles, id, or email)
router.patch(
  '/profile',
  rejectForgedOwnerFields(['id', 'userId', 'role', 'roles', 'email', 'status', 'password', 'passwordHash'], {
    resourceName: '學生個人資料',
  }),
  validateBody(updateStudentProfileSchema),
  (req, res, next) => studentController.updateProfile(req, res, next)
);

// 3. Record active study time with duration validation and atomic upsert
router.post(
  '/study-time',
  rejectForgedOwnerFields(['id', 'userId', 'user'], { resourceName: '研讀時長紀錄' }),
  validateBody(recordStudyTimeSchema),
  (req, res, next) => studentController.recordStudyTime(req, res, next)
);

// 4. Get aggregated study time statistics
router.get('/study-time', (req, res, next) => studentController.getStudyTime(req, res, next));

// 5. Get dynamic learning progress & analytics across 4 work items
router.get('/progress-analytics', (req, res, next) => studentController.getProgressAnalytics(req, res, next));

// 6. Get comprehensive weakness diagnostic analytics across all official work items (INT-007-B)
router.get('/weakness-analysis', (req, res, next) => studentController.getWeaknessAnalysis(req, res, next));

// 7. Get single subject weakness diagnosis & snapshot details
router.get('/weakness-analysis/:subjectId', (req, res, next) => studentController.getSubjectWeaknessAnalysis(req, res, next));

// 8. Force recalculate weakness diagnosis & refresh snapshots (with 10s cooldown rate limit)
router.post(
  '/weakness-analysis/recalculate',
  rejectForgedOwnerFields(['id', 'userId', 'user'], { resourceName: '弱點診斷' }),
  (req, res, next) => studentController.recalculateWeaknessAnalysis(req, res, next)
);

// 9. Get paginated mock exam history with KPI summary and work-item breakdown (INT-008-B)
router.get(
  '/exam-history',
  validateQuery(examHistoryQuerySchema),
  (req, res, next) => studentController.getExamHistory(req, res, next)
);

// 10. Get longitudinal mock exam growth analytics and section dynamics (INT-008-B)
router.get(
  '/exam-growth-analytics',
  validateQuery(examGrowthAnalyticsQuerySchema),
  (req, res, next) => studentController.getExamGrowthAnalytics(req, res, next)
);

// 11. Get assignments dispatched to student's enrolled classrooms
router.get('/my-assignments', (req, res, next) => studentController.getMyAssignments(req, res, next));

// 12. Student question bookmarks & study notes (QuestionBookmark PostgreSQL sync)
router.get('/bookmarks', (req, res, next) => studentController.listBookmarks(req, res, next));

router.put(
  '/bookmarks/:questionId',
  rejectForgedOwnerFields(['id', 'userId', 'user'], { resourceName: '題庫書籤' }),
  validateParams(bookmarkQuestionParamSchema),
  validateBody(upsertQuestionBookmarkSchema),
  (req, res, next) => studentController.upsertBookmark(req, res, next)
);

router.delete(
  '/bookmarks/:questionId',
  validateParams(bookmarkQuestionParamSchema),
  (req, res, next) => studentController.removeBookmark(req, res, next)
);

export const studentRoutes = router;
