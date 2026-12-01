import { Request, Response, NextFunction } from 'express';
import { adminService } from './admin.service.js';

function parseValidatedPositiveInt(raw: unknown, fallback: number): number {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1) {
    return raw;
  }
  if (typeof raw === 'string' && /^\d+$/.test(raw)) {
    const parsed = parseInt(raw, 10);
    if (parsed >= 1) {
      return parsed;
    }
  }
  return fallback;
}

export class AdminController {
  async listTeacherApplications(req: Request, res: Response, next: NextFunction) {
    try {
      const status = req.query.status as 'PENDING' | 'APPROVED' | 'REJECTED' | undefined;
      const page = parseValidatedPositiveInt(req.query.page, 1);
      const limit = parseValidatedPositiveInt(req.query.limit, 20);

      const result = await adminService.listTeacherApplications(status, page, limit);

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async approveTeacherApplication(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await adminService.approveTeacherApplication(
        id,
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      return res.status(200).json({
        success: true,
        data: {
          application: updated,
          message: '教師身分審核已核准，該使用者已獲得 TEACHER 權限',
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async rejectTeacherApplication(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await adminService.rejectTeacherApplication(
        id,
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      return res.status(200).json({
        success: true,
        data: {
          application: updated,
          message: '教師身分審核已退回',
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async listAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const page = parseValidatedPositiveInt(req.query.page, 1);
      const limit = parseValidatedPositiveInt(req.query.limit, 50);

      const result = await adminService.listAuditLogs(page, limit);

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getPlatformOverview(req: Request, res: Response, next: NextFunction) {
    try {
      const overview = await adminService.getPlatformOverview();
      return res.status(200).json({
        success: true,
        data: overview,
      });
    } catch (error) {
      return next(error);
    }
  }

  async listUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.listUsers(req.query as any);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateUserStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const targetUserId = req.params.id as string;
      const updated = await adminService.updateUserStatus(
        req.user!.id,
        targetUserId,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );

      return res.status(200).json({
        success: true,
        data: updated,
        message: '使用者帳號狀態已更新',
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateUserRole(req: Request, res: Response, next: NextFunction) {
    try {
      const targetUserId = req.params.id as string;
      const updated = await adminService.updateUserRole(
        req.user!.id,
        targetUserId,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );

      return res.status(200).json({
        success: true,
        data: updated,
        message: '使用者角色權限已更新',
      });
    } catch (error) {
      return next(error);
    }
  }

  async listQuestions(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.listQuestions(req.query as any);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async createQuestion(req: Request, res: Response, next: NextFunction) {
    try {
      const question = await adminService.createQuestion(
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );
      return res.status(201).json({
        success: true,
        data: { question },
        message: '題目已成功新增至題庫並留存稽核日誌',
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateQuestion(req: Request, res: Response, next: NextFunction) {
    try {
      const question = await adminService.updateQuestion(
        req.user!.id,
        req.params.id as string,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );
      return res.status(200).json({
        success: true,
        data: { question },
        message: '題目內容已更新並留存稽核日誌',
      });
    } catch (error) {
      return next(error);
    }
  }

  async archiveQuestion(req: Request, res: Response, next: NextFunction) {
    try {
      const question = await adminService.archiveQuestion(
        req.user!.id,
        req.params.id as string,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );
      return res.status(200).json({
        success: true,
        data: { question },
        message: '題目已下架封存（保留歷史作答關聯）',
      });
    } catch (error) {
      return next(error);
    }
  }

  async listPracticals(_req: Request, res: Response, next: NextFunction) {
    try {
      const result = await adminService.listPracticals();
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async updatePracticalTask(req: Request, res: Response, next: NextFunction) {
    try {
      const task = await adminService.updatePracticalTask(
        req.user!.id,
        req.params.id as string,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );
      return res.status(200).json({
        success: true,
        data: { task },
        message: '術科題組設定已更新並寫入稽核日誌',
      });
    } catch (error) {
      return next(error);
    }
  }

  async updatePracticalStep(req: Request, res: Response, next: NextFunction) {
    try {
      const step = await adminService.updatePracticalStep(
        req.user!.id,
        req.params.stepId as string,
        req.body,
        req.ip,
        req.headers['user-agent'] as string | undefined
      );
      return res.status(200).json({
        success: true,
        data: { step },
        message: '術科操作步驟已更新並寫入稽核日誌',
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const adminController = new AdminController();
