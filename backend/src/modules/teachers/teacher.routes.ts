import express, { Router } from 'express';
import { teacherController } from './teacher.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import {
  applyTeacherSchema,
  resubmitTeacherApplicationSchema,
  teacherApplicationIdParamSchema,
  teacherDocumentParamSchema,
  updateTeacherProfileSchema,
} from './teacher.schema.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';
import { MAX_TEACHER_DOC_BYTES } from '../../services/teacher-document-storage.service.js';
import { teacherDocumentUploadRateLimiter } from '../../middleware/rate-limiter.js';

const router = Router();

router.use(authenticate);

// Raw binary parser scoped ONLY to private teacher verification document uploads (<= 5 MB)
const rawDocumentUploadParser = express.raw({
  type: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/octet-stream',
  ],
  limit: MAX_TEACHER_DOC_BYTES + 1024, // allow 1KB headroom so validator returns clean 400 FILE_TOO_LARGE
});

router.post(
  '/applications',
  rejectForgedOwnerFields(['userId'], { resourceName: '教師身分申請' }),
  validateBody(applyTeacherSchema),
  (req, res, next) => teacherController.submitApplication(req, res, next)
);

router.get(
  '/applications',
  rejectForgedOwnerFields(['userId'], { resourceName: '教師身分申請' }),
  (req, res, next) => teacherController.getMyApplications(req, res, next)
);

router.get(
  '/my-application',
  rejectForgedOwnerFields(['userId'], { resourceName: '教師身分申請' }),
  (req, res, next) => teacherController.getMyApplication(req, res, next)
);

router.patch(
  '/applications/:id/resubmit',
  validateParams(teacherApplicationIdParamSchema),
  rejectForgedOwnerFields(['userId'], { resourceName: '教師身分申請' }),
  validateBody(resubmitTeacherApplicationSchema),
  (req, res, next) => teacherController.resubmitApplication(req, res, next)
);

router.post(
  '/applications/:id/documents',
  teacherDocumentUploadRateLimiter,
  validateParams(teacherApplicationIdParamSchema),
  rawDocumentUploadParser,
  (req, res, next) => teacherController.uploadDocument(req, res, next)
);

router.get(
  '/applications/:id/documents/:docId/view',
  validateParams(teacherDocumentParamSchema),
  (req, res, next) => teacherController.getDocumentViewUrl(req, res, next)
);

router.get(
  '/profile',
  requireRoles(['TEACHER', 'ADMIN']),
  (req, res, next) => teacherController.getMyProfile(req, res, next)
);

router.patch(
  '/profile',
  requireRoles(['TEACHER', 'ADMIN']),
  rejectForgedOwnerFields(['userId', 'id', 'isVerified'], { resourceName: '教師教學檔案' }),
  validateBody(updateTeacherProfileSchema),
  (req, res, next) => teacherController.updateMyProfile(req, res, next)
);

export const teacherRoutes = router;
