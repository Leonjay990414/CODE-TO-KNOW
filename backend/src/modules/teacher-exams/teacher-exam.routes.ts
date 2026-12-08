import express, { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { MAX_TEACHER_DOC_BYTES } from '../../services/teacher-document-storage.service.js';
import { requireRoles } from '../../middleware/authorize.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import { teacherExamController } from './teacher-exam.controller.js';
import {
  BatchQuestionActionSchema,
  CreatePaperVersionSchema,
  CreateTeacherExamPaperSchema,
  DispatchPaperToClassesSchema,
  TeacherQuestionBankQuerySchema,
  UpdateTeacherExamPaperSchema,
} from './teacher-exam.schema.js';

export const teacherExamRoutes = Router();

// Strictly restricted to TEACHER and ADMIN roles (students get 403 Forbidden)
teacherExamRoutes.use(authenticate);
teacherExamRoutes.use(requireRoles(['TEACHER', 'ADMIN']));

// Question Bank Management Center
teacherExamRoutes.get(
  '/question-bank',
  validateQuery(TeacherQuestionBankQuerySchema),
  (req, res, next) => teacherExamController.getQuestionBank(req, res, next),
);

teacherExamRoutes.post(
  '/question-bank/batch',
  validateBody(BatchQuestionActionSchema),
  (req, res, next) => teacherExamController.batchOperateQuestions(req, res, next),
);

// Exam Paper Builder, Versioning, Class Dispatch & Student Results Analytics
teacherExamRoutes.get('/exam-papers', (req, res, next) =>
  teacherExamController.listExamPapers(req, res, next),
);

teacherExamRoutes.post(
  '/exam-papers',
  validateBody(CreateTeacherExamPaperSchema),
  (req, res, next) => teacherExamController.createExamPaper(req, res, next),
);

teacherExamRoutes.get('/exam-papers/:id', (req, res, next) =>
  teacherExamController.getExamPaperDetail(req, res, next),
);

teacherExamRoutes.patch(
  '/exam-papers/:id',
  validateBody(UpdateTeacherExamPaperSchema),
  (req, res, next) => teacherExamController.updateExamPaper(req, res, next),
);

teacherExamRoutes.post('/exam-papers/:id/clone', (req, res, next) =>
  teacherExamController.cloneExamPaper(req, res, next),
);

teacherExamRoutes.post(
  '/exam-papers/:id/versions',
  validateBody(CreatePaperVersionSchema),
  (req, res, next) => teacherExamController.createPaperVersion(req, res, next),
);

teacherExamRoutes.post(
  '/exam-papers/:id/dispatch',
  validateBody(DispatchPaperToClassesSchema),
  (req, res, next) => teacherExamController.dispatchPaperToClasses(req, res, next),
);

teacherExamRoutes.get('/exam-papers/:id/analytics', (req, res, next) =>
  teacherExamController.getPaperAnalytics(req, res, next),
);

// Exam Paper, Analytics & Question Bank Exports (DOCX / PDF / XLSX / CSV)
teacherExamRoutes.get('/exam-papers/:id/export', (req, res, next) =>
  teacherExamController.exportExamPaper(req, res, next),
);

teacherExamRoutes.get('/exam-papers/:id/analytics-export', (req, res, next) =>
  teacherExamController.exportPaperAnalytics(req, res, next),
);

teacherExamRoutes.get('/question-bank/export', (req, res, next) =>
  teacherExamController.exportQuestionBank(req, res, next),
);

// Teacher Drop-Upload Private Attachments (<= 5 MB)
const rawAttachmentParser = express.raw({
  type: [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'text/plain',
    'text/csv',
    'application/json',
    'application/octet-stream',
  ],
  limit: MAX_TEACHER_DOC_BYTES + 1024,
});

teacherExamRoutes.get('/attachments', (req, res, next) =>
  teacherExamController.listAttachments(req, res, next),
);

teacherExamRoutes.post('/attachments', rawAttachmentParser, (req, res, next) =>
  teacherExamController.uploadAttachment(req, res, next),
);

teacherExamRoutes.get('/attachments/:id/download', (req, res, next) =>
  teacherExamController.downloadAttachment(req, res, next),
);

teacherExamRoutes.delete('/attachments/:id', (req, res, next) =>
  teacherExamController.deleteAttachment(req, res, next),
);
