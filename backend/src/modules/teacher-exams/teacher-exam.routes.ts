import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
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
