import { Router } from 'express';
import { aiController } from './ai.controller.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';
import {
  aiSessionIdParamSchema,
  createAiSessionSchema,
  sendAiMessageSchema,
} from './ai.schema.js';

const router = Router();

// Public honest AI service mode status (never pretends LLM integration)
router.get('/status', (req, res, next) => aiController.getStatus(req, res, next));

// Authenticated & IDOR-scoped AI tutoring sessions persisted to PostgreSQL
router.get('/sessions', authenticate, (req, res, next) =>
  aiController.listSessions(req, res, next)
);

router.post(
  '/sessions',
  authenticate,
  rejectForgedOwnerFields(['id', 'userId', 'user'], { resourceName: 'AI 對話建立' }),
  validateBody(createAiSessionSchema),
  (req, res, next) => aiController.createSession(req, res, next)
);

router.get(
  '/sessions/:id',
  authenticate,
  validateParams(aiSessionIdParamSchema),
  (req, res, next) => aiController.getSessionDetail(req, res, next)
);

router.post(
  '/sessions/:id/messages',
  authenticate,
  validateParams(aiSessionIdParamSchema),
  rejectForgedOwnerFields(['id', 'userId', 'sessionId', 'role'], { resourceName: 'AI 對話訊息' }),
  validateBody(sendAiMessageSchema),
  (req, res, next) => aiController.sendMessage(req, res, next)
);

export const aiRoutes = router;
