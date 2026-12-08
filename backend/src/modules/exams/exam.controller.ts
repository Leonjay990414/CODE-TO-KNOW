import { Request, Response, NextFunction } from 'express';
import { examService } from './exam.service.js';
import { OwnershipActor } from '../../utils/ownership.js';
import { env } from '../../config/env.js';
import { UnauthorizedError } from '../../utils/errors.js';

export interface ResolveActorOptions {
  /** Allow unauthenticated read-only browsing of public catalog endpoints (never accesses user records). */
  allowAnonymousCatalog?: boolean;
}

export function resolveExamActor(req: Request, options: ResolveActorOptions = {}): OwnershipActor {
  if (req.user) {
    return { id: req.user.id, roles: req.user.roles };
  }

  // Strictly restrict x-user-id header bypass to isolated unit tests (NODE_ENV === 'test') ONLY.
  // In development and production/staging, client headers are NEVER trusted for authentication.
  if (env.NODE_ENV === 'test') {
    const customUserId = req.headers['x-user-id'];
    const actorId =
      typeof customUserId === 'string' && customUserId.trim()
        ? customUserId.trim()
        : 'demo-student';
    return {
      id: actorId,
      roles: ['STUDENT'],
    };
  }

  if (options.allowAnonymousCatalog) {
    return {
      id: '__anonymous_guest__',
      roles: [],
    };
  }

  throw new UnauthorizedError('請先登入以存取或儲存個人測驗與學習紀錄', 'UNAUTHENTICATED');
}

export class ExamController {
  async generateExam(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = resolveExamActor(req);
      const result = await examService.generateExam(actor, req.body);
      return res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getActiveAttempt(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = resolveExamActor(req);
      const result = await examService.getActiveAttempt(actor);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getAttemptById(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = resolveExamActor(req);
      const { id } = req.params;
      const result = await examService.getAttemptById(actor, id);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async saveDraftProgress(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = resolveExamActor(req);
      const { id } = req.params;
      const result = await examService.saveDraftProgress(actor, id, req.body);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async submitExam(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = resolveExamActor(req);
      const { id } = req.params;
      const result = await examService.submitExam(actor, id, req.body);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getScoreReport(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = resolveExamActor(req);
      const { id } = req.params;
      const result = await examService.getScoreReport(actor, id);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getExamHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = resolveExamActor(req);
      const result = await examService.getExamHistory(actor);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const examController = new ExamController();
