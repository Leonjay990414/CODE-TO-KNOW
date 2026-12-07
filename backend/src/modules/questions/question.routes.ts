import { Router } from 'express';
import { questionController } from './question.controller.js';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { validateBody, validateQuery, validateParams } from '../../middleware/validate.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';
import {
  AnalyzeExplanationBodySchema,
  FollowupExplanationBodySchema,
  GetQuestionsQuerySchema,
  QuestionIdParamSchema,
  QuestionKeyParamSchema,
} from './question.schema.js';

export const questionRoutes = Router();
export const certificationRoutes = Router();

// /api/certifications
certificationRoutes.get('/', (req, res, next) => questionController.getCertifications(req, res, next));

// /api/questions/deep-explanation/* (registered BEFORE /:id UUID param)
questionRoutes.get(
  '/deep-explanation/:questionKey',
  optionalAuthenticate,
  validateParams(QuestionKeyParamSchema),
  (req, res, next) => questionController.getPublicDeepExplanation(req, res, next)
);

questionRoutes.post(
  '/deep-explanation/:questionKey/analyze',
  authenticate,
  rejectForgedOwnerFields(['userId']),
  validateParams(QuestionKeyParamSchema),
  validateBody(AnalyzeExplanationBodySchema),
  (req, res, next) => questionController.analyzeExplanationForStudent(req, res, next)
);

questionRoutes.post(
  '/deep-explanation/:questionKey/followup',
  authenticate,
  rejectForgedOwnerFields(['userId']),
  validateParams(QuestionKeyParamSchema),
  validateBody(FollowupExplanationBodySchema),
  (req, res, next) => questionController.answerExplanationFollowup(req, res, next)
);

// /api/questions
questionRoutes.get('/', validateQuery(GetQuestionsQuerySchema), (req, res, next) =>
  questionController.getQuestions(req, res, next)
);

questionRoutes.get('/:id', validateParams(QuestionIdParamSchema), (req, res, next) =>
  questionController.getQuestionById(req, res, next)
);
