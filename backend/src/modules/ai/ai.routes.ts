import { Router } from 'express';
import { aiController } from './ai.controller.js';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { aiRateLimiter } from '../../middleware/rate-limiter.js';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { rejectForgedOwnerFields } from '../../utils/ownership.js';
import {
  aiAskSchema,
  aiChatSchema,
  aiCodeReviewSchema,
  aiExplainSchema,
  aiRagSearchQuerySchema,
  aiSessionIdParamSchema,
  aiStudyAssistantSchema,
  createAiSessionSchema,
  sendAiMessageSchema,
} from './ai.schema.js';

const router = Router();

// Public honest AI service mode status (never pretends LLM integration)
router.get('/status', (req, res, next) => aiController.getStatus(req, res, next));

// Public AI health & runtime telemetry (zero internal URLs/secrets)
router.get('/health', (req, res, next) => aiController.getHealth(req, res, next));

// Authenticated sanitized Ollama model catalog + Apache-2.0 license notice
router.get('/models', authenticate, (req, res, next) => aiController.getModels(req, res, next));

// Public/optional-auth local RAG knowledge base retrieval
router.get(
  '/rag-search',
  optionalAuthenticate,
  validateQuery(aiRagSearchQuerySchema),
  (req, res, next) => aiController.ragSearch(req, res, next)
);

// Public/optional-auth grounded Socratic + RAG + optional Ollama Qwen assistant
router.post(
  '/ask',
  optionalAuthenticate,
  aiRateLimiter,
  validateBody(aiAskSchema),
  (req, res, next) => aiController.ask(req, res, next)
);

// Authenticated multi-turn chat with optional PostgreSQL session persistence
router.post(
  '/chat',
  authenticate,
  aiRateLimiter,
  rejectForgedOwnerFields(['id', 'userId', 'user'], { resourceName: 'AI 對話' }),
  validateBody(aiChatSchema),
  (req, res, next) => aiController.chat(req, res, next)
);

// Authenticated question explainer separating official DB/RAG answer note from Socratic AI explanation
router.post(
  '/explain',
  authenticate,
  aiRateLimiter,
  validateBody(aiExplainSchema),
  (req, res, next) => aiController.explain(req, res, next)
);

// Authenticated HTML/CSS/JS code review (35 static rules + Qwen3/RAG; never auto-modifies user code)
router.post(
  '/code-review',
  authenticate,
  aiRateLimiter,
  validateBody(aiCodeReviewSchema),
  (req, res, next) => aiController.codeReview(req, res, next)
);

// Authenticated personal study assistant strictly scoped to actor.id
router.post(
  '/study-assistant',
  authenticate,
  aiRateLimiter,
  rejectForgedOwnerFields(['userId', 'studentId', 'targetUserId', 'user'], {
    resourceName: '個人學習診斷',
  }),
  validateBody(aiStudyAssistantSchema),
  (req, res, next) => aiController.studyAssistant(req, res, next)
);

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
  aiRateLimiter,
  validateParams(aiSessionIdParamSchema),
  rejectForgedOwnerFields(['id', 'userId', 'sessionId', 'role'], { resourceName: 'AI 對話訊息' }),
  validateBody(sendAiMessageSchema),
  (req, res, next) => aiController.sendMessage(req, res, next)
);

export const aiRoutes = router;
