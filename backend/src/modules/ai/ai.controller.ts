import { Request, Response, NextFunction } from 'express';
import { aiService } from './ai.service.js';
import { requireActor } from '../../utils/ownership.js';
import {
  AiAskInput,
  AiChatInput,
  AiCodeReviewInput,
  AiExplainInput,
  AiRagSearchQueryInput,
  AiStudyAssistantInput,
} from './ai.schema.js';

export class AiController {
  async getStatus(_req: Request, res: Response, next: NextFunction) {
    try {
      const status = await aiService.getServiceStatus();
      return res.status(200).json({
        success: true,
        data: status,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getHealth(_req: Request, res: Response, next: NextFunction) {
    try {
      const health = await aiService.getHealthStatus();
      return res.status(200).json({
        success: true,
        data: health,
      });
    } catch (err) {
      return next(err);
    }
  }

  async getModels(_req: Request, res: Response, next: NextFunction) {
    try {
      const models = await aiService.getAvailableModels();
      return res.status(200).json({
        success: true,
        data: models,
      });
    } catch (err) {
      return next(err);
    }
  }

  ragSearch(req: Request, res: Response, next: NextFunction) {
    try {
      const query = req.query as unknown as AiRagSearchQueryInput;
      const result = aiService.ragSearch(query.q, query.limit);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async ask(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = req.user ? { id: req.user.id, roles: req.user.roles } : null;
      const result = await aiService.askAssistant(actor, req.body as AiAskInput);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async chat(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const result = await aiService.chat(actor, req.body as AiChatInput);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async explain(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const result = await aiService.explainQuestion(actor, req.body as AiExplainInput);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async codeReview(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const result = await aiService.reviewCode(actor, req.body as AiCodeReviewInput);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async studyAssistant(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const result = await aiService.studyAssistant(actor, req.body as AiStudyAssistantInput);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }

  async listSessions(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const sessions = await aiService.listSessions(actor);
      return res.status(200).json({
        success: true,
        data: { sessions },
      });
    } catch (err) {
      return next(err);
    }
  }

  async createSession(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const session = await aiService.createSession(actor, req.body);
      return res.status(201).json({
        success: true,
        data: { session },
        message: '已建立 AI 學習引導對話',
      });
    } catch (err) {
      return next(err);
    }
  }

  async getSessionDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const session = await aiService.getSessionDetail(actor, req.params.id);
      return res.status(200).json({
        success: true,
        data: { session },
      });
    } catch (err) {
      return next(err);
    }
  }

  async sendMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const result = await aiService.sendMessage(actor, req.params.id, req.body);
      return res.status(201).json({
        success: true,
        data: result,
      });
    } catch (err) {
      return next(err);
    }
  }
}

export const aiController = new AiController();
