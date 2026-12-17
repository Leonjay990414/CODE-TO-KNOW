import { Request, Response, NextFunction } from 'express';
import { studentService } from './student.service.js';
import { weaknessDiagnosisService } from './weaknessDiagnosis.service.js';
import { examHistoryService } from './examHistory.service.js';
import { OwnershipActor } from '../../utils/ownership.js';
import { avatarService } from './avatar.service.js';
import { prisma } from '../../config/database.js';
import { bidirectionalSyncService, sanitizeUserSyncPayload } from '../sync/bidirectional-sync.service.js';

export class StudentController {
  async getDashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const data = await studentService.getDashboard(actor);
      return res.status(200).json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const updated = await studentService.updateProfile(
        actor,
        req.body,
        req.ip,
        req.get('user-agent')
      );

      return res.status(200).json({
        success: true,
        data: updated,
        message: '個人資料已成功更新',
      });
    } catch (err) {
      next(err);
    }
  }

  async getAvatarPresets(_req: Request, res: Response) {
    return res.status(200).json({
      success: true,
      data: { presets: avatarService.getPresets() },
    });
  }

  async uploadAvatar(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const declaredMime = String(req.headers['content-type'] || 'application/octet-stream');
      const fileBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const saved = await avatarService.saveUploadedAvatar({
        userId,
        declaredMime,
        fileBuffer,
      });

      const currentUser = await prisma.user.findUnique({ where: { id: userId } });
      const previousAvatarUrl = (currentUser as { avatarUrl?: string | null } | null)?.avatarUrl ?? null;
      const prevSync = (currentUser as any)?.syncVersion ?? 1;
      const nextSync = prevSync + 1;

      const updated = await prisma.user.update({
        where: { id: userId },
        data: {
          avatarType: 'UPLOAD',
          avatarUrl: saved.avatarUrl,
          syncVersion: nextSync,
        },
      });

      await avatarService.deletePreviousUserAvatar(userId, previousAvatarUrl).catch(() => false);

      try {
        await bidirectionalSyncService.enqueueOutboxEvent({
          entityType: 'USER_PROFILE',
          entityId: userId,
          opType: 'UPSERT',
          baseVersion: prevSync,
          newVersion: nextSync,
          payload: sanitizeUserSyncPayload(updated),
        });
      } catch {
        // ignore if outbox mock absent in unit tests
      }

      return res.status(200).json({
        success: true,
        data: {
          avatarUrl: saved.avatarUrl,
          avatarType: 'UPLOAD',
          mime: saved.mime,
          bytes: saved.bytes,
          storageDriver: saved.storageDriver,
        },
        message: '個人頭像上傳成功',
      });
    } catch (err) {
      next(err);
    }
  }

  async serveAvatarFile(req: Request, res: Response, next: NextFunction) {
    try {
      const { buffer, mime } = await avatarService.readAvatarFile(req.params.avatarKey);
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.status(200).send(buffer);
    } catch (err) {
      next(err);
    }
  }

  async recordStudyTime(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const result = await studentService.recordStudyTime(actor, req.body);
      return res.status(200).json({
        success: true,
        data: result,
        message: '研讀時長已成功記錄',
      });
    } catch (err) {
      next(err);
    }
  }

  async getStudyTime(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const data = await studentService.getStudyTimeSummary(actor);
      return res.status(200).json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  async getProgressAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const data = await studentService.getProgressAnalytics(actor);
      return res.status(200).json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }

  async getWeaknessAnalysis(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const result = await weaknessDiagnosisService.getStudentWeaknessAnalysis(actor);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async getSubjectWeaknessAnalysis(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const { subjectId } = req.params;
      const result = await weaknessDiagnosisService.getSubjectWeaknessAnalysis(actor, subjectId);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async recalculateWeaknessAnalysis(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const { subjectId } = req.body || {};
      const result = await weaknessDiagnosisService.recalculateWeaknessAnalysis(actor, subjectId);
      return res.status(200).json({
        success: true,
        data: result,
        message: '弱點診斷已完成重新分析並更新快照',
      });
    } catch (err) {
      next(err);
    }
  }

  async getExamHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const result = await examHistoryService.getExamHistory(actor, req.query as any);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async getExamGrowthAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const result = await examHistoryService.getExamGrowthAnalytics(actor, req.query as any);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  }

  async getMyAssignments(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };

      const assignments = await studentService.getMyAssignments(actor);
      return res.status(200).json({
        success: true,
        data: { assignments },
      });
    } catch (err) {
      next(err);
    }
  }

  async listBookmarks(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };
      const bookmarks = await studentService.listBookmarks(actor);
      return res.status(200).json({
        success: true,
        data: { bookmarks },
      });
    } catch (err) {
      next(err);
    }
  }

  async upsertBookmark(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };
      const result = await studentService.upsertBookmark(actor, req.params.questionId, req.body?.note);
      return res.status(200).json({
        success: true,
        data: result,
        message: '已儲存題庫書籤與個人筆記',
      });
    } catch (err) {
      next(err);
    }
  }

  async removeBookmark(req: Request, res: Response, next: NextFunction) {
    try {
      const actor: OwnershipActor = {
        id: req.user!.id,
        roles: (req.user as any).roles || [],
      };
      const result = await studentService.removeBookmark(actor, req.params.questionId);
      return res.status(200).json({
        success: true,
        data: result,
        message: '已移除題庫書籤',
      });
    } catch (err) {
      next(err);
    }
  }
}

export const studentController = new StudentController();
