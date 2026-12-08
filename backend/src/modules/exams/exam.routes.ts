import { Router } from 'express';
import { examController } from './exam.controller.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import { optionalAuthenticate } from '../../middleware/authenticate.js';
import {
  GenerateExamInputSchema,
  SaveExamDraftInputSchema,
  SubmitExamInputSchema,
  ExamAttemptIdParamSchema,
} from './exam.schema.js';

export const examRoutes = Router();

// Apply optional authentication across all exam routes
examRoutes.use(optionalAuthenticate);

// Generate new randomized mock exam (official or teacher-assigned version)
examRoutes.post(
  '/generate',
  validateBody(GenerateExamInputSchema),
  (req, res, next) => examController.generateExam(req, res, next)
);

// Restore user's latest IN_PROGRESS exam after page reload
examRoutes.get('/active', (req, res, next) =>
  examController.getActiveAttempt(req, res, next)
);

// Get user's exam history
examRoutes.get('/history', (req, res, next) =>
  examController.getExamHistory(req, res, next)
);

// Restore a specific IN_PROGRESS exam attempt by ID
examRoutes.get(
  '/:id',
  validateParams(ExamAttemptIdParamSchema),
  (req, res, next) => examController.getAttemptById(req, res, next)
);

// Persist draft selected option IDs & review markers during IN_PROGRESS exam
examRoutes.patch(
  '/:id/draft',
  validateParams(ExamAttemptIdParamSchema),
  validateBody(SaveExamDraftInputSchema),
  (req, res, next) => examController.saveDraftProgress(req, res, next)
);

// Submit answers and evaluate exam
examRoutes.post(
  '/:id/submit',
  validateParams(ExamAttemptIdParamSchema),
  validateBody(SubmitExamInputSchema),
  (req, res, next) => examController.submitExam(req, res, next)
);

// Retrieve score report and snapshots
examRoutes.get(
  '/:id/report',
  validateParams(ExamAttemptIdParamSchema),
  (req, res, next) => examController.getScoreReport(req, res, next)
);
