import { Request, Response, NextFunction } from 'express';
import { announcementService } from './announcement.service.js';
import { hasAdminOverrideRole } from '../../utils/ownership.js';
import { ListAnnouncementsQuery } from './announcement.schema.js';

export class AnnouncementController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const isAdmin = Boolean(req.user && hasAdminOverrideRole(req.user.roles));
      const result = await announcementService.listAnnouncements(
        req.query as unknown as ListAnnouncementsQuery,
        isAdmin
      );
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const announcement = await announcementService.createAnnouncement(
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(201).json({
        success: true,
        data: { announcement },
        message: '平台公告已建立',
      });
    } catch (error) {
      return next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const announcement = await announcementService.updateAnnouncement(
        req.params.id,
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json({
        success: true,
        data: { announcement },
        message: '平台公告已更新',
      });
    } catch (error) {
      return next(error);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await announcementService.deleteAnnouncement(
        req.params.id,
        req.user!.id,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json({
        success: true,
        data: result,
        message: '平台公告已刪除',
      });
    } catch (error) {
      return next(error);
    }
  }

  async getPublicGameConfigs(_req: Request, res: Response, next: NextFunction) {
    try {
      const setting = await announcementService.getPublicGameConfigs();
      return res.status(200).json({
        success: true,
        data: setting,
      });
    } catch (error) {
      return next(error);
    }
  }

  async recordGameSession(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await announcementService.recordGameSession(req.user?.id ?? null, req.body);
      return res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const announcementController = new AnnouncementController();
