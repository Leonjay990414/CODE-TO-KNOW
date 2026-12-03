import { Request, Response, NextFunction } from 'express';
import { persistentEmailService } from '../../services/persistent-email.service.js';
import { UnauthorizedError } from '../../utils/errors.js';
import type { EmailDeliveryAttemptStatus, EmailNotificationCategory } from '@prisma/client';

export class NotificationController {
  async listNotifications(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入');
      }

      const data = await persistentEmailService.getUserNotifications(req.user.id, {
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        category: req.query.category as EmailNotificationCategory | undefined,
        unreadOnly: req.query.unreadOnly === 'true' || (req.query.unreadOnly as unknown) === true,
      });

      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async markRead(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入');
      }

      const data = await persistentEmailService.markNotificationRead(req.user.id, req.params.id);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async markAllRead(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入');
      }

      const data = await persistentEmailService.markAllNotificationsRead(req.user.id);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getPreferences(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入');
      }

      const preferences = await persistentEmailService.getUserPreferences(req.user.id);
      return res.status(200).json({ success: true, data: { preferences } });
    } catch (error) {
      return next(error);
    }
  }

  async updatePreferences(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入');
      }

      const preferences = await persistentEmailService.updateUserPreferences(req.user.id, req.body);
      return res.status(200).json({
        success: true,
        data: { preferences, message: '通知偏好設定已儲存' },
      });
    } catch (error) {
      return next(error);
    }
  }

  // ==========================================
  // Admin Email Operations Endpoints
  // ==========================================

  async getAdminStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const probeGas = req.query.probeGas === 'true' || (req.query.probeGas as unknown) === true;
      const data = await persistentEmailService.getAdminEmailStatus(probeGas);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async getAdminLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await persistentEmailService.getAdminDeliveryLogs({
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        status: req.query.status as EmailDeliveryAttemptStatus | undefined,
      });
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async listTemplates(_req: Request, res: Response, next: NextFunction) {
    try {
      const templates = await persistentEmailService.listEmailTemplates();
      return res.status(200).json({ success: true, data: { templates } });
    } catch (error) {
      return next(error);
    }
  }

  async updateTemplate(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入');
      }
      const template = await persistentEmailService.updateEmailTemplate(
        req.user.id,
        req.params.code,
        req.body,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json({
        success: true,
        data: { template, message: '郵件樣板設定已更新' },
      });
    } catch (error) {
      return next(error);
    }
  }

  async sendTestEmail(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入');
      }

      const data = await persistentEmailService.sendAdminTestEmail({
        adminId: req.user.id,
        adminEmail: req.user.email,
        recipientEmail: req.body.recipientEmail,
        note: req.body.note,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      return next(error);
    }
  }

  async retryNotification(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new UnauthorizedError('尚未登入');
      }

      const data = await persistentEmailService.retryNotification(
        req.user.id,
        req.params.id,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async processQueue(req: Request, res: Response, next: NextFunction) {
    try {
      const limit = req.body?.limit ? Number(req.body.limit) : 10;
      const data = await persistentEmailService.processDueQueue(limit);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }
}

export const notificationController = new NotificationController();
