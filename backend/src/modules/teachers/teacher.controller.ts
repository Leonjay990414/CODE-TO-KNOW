import { Request, Response, NextFunction } from 'express';
import { teacherService } from './teacher.service.js';
import { BadRequestError } from '../../utils/errors.js';

export class TeacherController {
  async submitApplication(req: Request, res: Response, next: NextFunction) {
    try {
      const application = await teacherService.submitApplication(
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      return res.status(201).json({
        success: true,
        data: {
          application,
          message: '教師身分申請已送出，管理員將於 1-3 個工作天內完成審核',
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getMyApplication(req: Request, res: Response, next: NextFunction) {
    try {
      const application = await teacherService.getMyApplication(req.user!.id);

      return res.status(200).json({
        success: true,
        data: { application },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getMyApplications(req: Request, res: Response, next: NextFunction) {
    try {
      const applications = await teacherService.getMyApplications(req.user!.id);

      return res.status(200).json({
        success: true,
        data: { applications },
      });
    } catch (error) {
      return next(error);
    }
  }

  async resubmitApplication(req: Request, res: Response, next: NextFunction) {
    try {
      const application = await teacherService.resubmitApplication(
        req.user!.id,
        req.params.id as string,
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      return res.status(200).json({
        success: true,
        data: {
          application,
          message: '補件資料已重新送審，管理員將儘速複審',
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async uploadDocument(req: Request, res: Response, next: NextFunction) {
    try {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        throw new BadRequestError(
          '請以二進位檔案格式上傳證明文件（支援 PDF、JPEG、PNG、WebP，上限 5 MB）',
          'EMPTY_FILE'
        );
      }

      const rawFileName =
        typeof req.headers['x-file-name'] === 'string'
          ? req.headers['x-file-name']
          : undefined;
      const declaredMime =
        typeof req.headers['content-type'] === 'string'
          ? req.headers['content-type']
          : undefined;

      const document = await teacherService.uploadDocument(
        req.user!.id,
        req.params.id as string,
        req.body,
        declaredMime,
        rawFileName,
        req.ip,
        req.headers['user-agent']
      );

      return res.status(201).json({
        success: true,
        data: {
          document,
          message: '證明文件已安全加密上傳至私有儲存空間',
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getDocumentViewUrl(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await teacherService.getDocumentViewUrl(
        { id: req.user!.id, roles: req.user!.roles },
        req.params.id as string,
        req.params.docId as string,
        req.ip,
        req.headers['user-agent']
      );

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Pragma', 'no-cache');

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      return next(error);
    }
  }

  async getMyProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const profile = await teacherService.getMyProfile(req.user!.id);
      return res.status(200).json({
        success: true,
        data: { profile },
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateMyProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const profile = await teacherService.updateMyProfile(
        req.user!.id,
        req.body,
        req.ip,
        req.headers['user-agent']
      );
      return res.status(200).json({
        success: true,
        data: {
          profile,
          message: '教師個人教學檔案已更新並寫入稽核紀錄',
        },
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const teacherController = new TeacherController();
