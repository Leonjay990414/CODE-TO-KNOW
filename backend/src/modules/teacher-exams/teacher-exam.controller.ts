import { Request, Response, NextFunction } from 'express';
import { requireActor } from '../../utils/ownership.js';
import { teacherExamService } from './teacher-exam.service.js';

export class TeacherExamController {
  async getQuestionBank(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherExamService.getQuestionBank(actor, req.query as any);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async batchOperateQuestions(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherExamService.batchOperateQuestions(
        actor,
        req.body,
        req.ip,
        req.get('user-agent'),
      );
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async listExamPapers(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherExamService.listExamPapers(actor);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async createExamPaper(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherExamService.createExamPaper(
        actor,
        req.body,
        req.ip,
        req.get('user-agent'),
      );
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async getExamPaperDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherExamService.getExamPaperDetail(actor, req.params.id);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async updateExamPaper(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherExamService.updateExamPaper(
        actor,
        req.params.id,
        req.body,
        req.ip,
        req.get('user-agent'),
      );
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async cloneExamPaper(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherExamService.cloneExamPaper(
        actor,
        req.params.id,
        req.ip,
        req.get('user-agent'),
      );
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async createPaperVersion(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherExamService.createPaperVersion(
        actor,
        req.params.id,
        req.body,
        req.ip,
        req.get('user-agent'),
      );
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async dispatchPaperToClasses(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherExamService.dispatchPaperToClasses(
        actor,
        req.params.id,
        req.body,
        req.ip,
        req.get('user-agent'),
      );
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async getPaperAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherExamService.getPaperAnalytics(actor, req.params.id);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }
}

export const teacherExamController = new TeacherExamController();
