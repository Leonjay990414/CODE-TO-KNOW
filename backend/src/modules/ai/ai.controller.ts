import { Request, Response, NextFunction } from 'express';
import { aiService } from './ai.service.js';
import { requireActor } from '../../utils/ownership.js';

export class AiController {
  getStatus(_req: Request, res: Response, next: NextFunction) {
    try {
      return res.status(200).json({
        success: true,
        data: aiService.getServiceStatus(),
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
