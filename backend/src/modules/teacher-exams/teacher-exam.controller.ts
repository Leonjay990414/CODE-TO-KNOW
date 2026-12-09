import { Request, Response, NextFunction } from 'express';
import { requireActor } from '../../utils/ownership.js';
import { teacherExamService } from './teacher-exam.service.js';
import { teacherAttachmentService } from './teacher-attachment.service.js';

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

  async exportExamPaper(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const format = req.query.format === 'pdf' ? 'pdf' : 'docx';
      const edition = req.query.edition === 'teacher' ? 'teacher' : 'student';
      const includeOfficialNumber =
        req.query.includeOfficialNumber === 'true' || req.query.includeOfficialNumber === '1';
      const file = await teacherExamService.exportExamPaper(actor, req.params.id, format, edition, {
        includeOfficialNumber,
      });
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(file.buffer);
    } catch (err) {
      return next(err);
    }
  }

  async exportPaperAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const rawFmt = String(req.query.format || 'xlsx').toLowerCase();
      const format = rawFmt === 'csv' ? 'csv' : rawFmt === 'pdf' ? 'pdf' : 'xlsx';
      const file = await teacherExamService.exportPaperAnalytics(actor, req.params.id, format);
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(file.buffer);
    } catch (err) {
      return next(err);
    }
  }

  async exportQuestionBank(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const rawFmt = String(req.query.format || 'xlsx').toLowerCase();
      const format = rawFmt === 'csv' ? 'csv' : rawFmt === 'pdf' ? 'pdf' : 'xlsx';
      const file = await teacherExamService.exportQuestionBank(actor, req.query as any, format);
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(file.buffer);
    } catch (err) {
      return next(err);
    }
  }

  async listAttachments(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const paperId = typeof req.query.paperId === 'string' ? req.query.paperId : undefined;
      const items = await teacherAttachmentService.listAttachments(actor, paperId);
      return res.status(200).json({ success: true, data: items });
    } catch (err) {
      return next(err);
    }
  }

  async uploadAttachment(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const rawName = decodeURIComponent(String(req.headers['x-file-name'] || 'attachment.pdf'));
      const examPaperId = typeof req.query.paperId === 'string' ? req.query.paperId : null;
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const data = await teacherAttachmentService.uploadAttachment(actor, {
        buffer,
        originalFileName: rawName,
        examPaperId,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      return res.status(201).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }

  async downloadAttachment(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const file = await teacherAttachmentService.downloadAttachment(actor, req.params.id);
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', 'sandbox');
      return res.status(200).send(file.buffer);
    } catch (err) {
      return next(err);
    }
  }

  async deleteAttachment(req: Request, res: Response, next: NextFunction) {
    try {
      const actor = requireActor(req);
      const data = await teacherAttachmentService.deleteAttachment(actor, req.params.id);
      return res.status(200).json({ success: true, data });
    } catch (err) {
      return next(err);
    }
  }
}

export const teacherExamController = new TeacherExamController();
