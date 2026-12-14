import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { bidirectionalSyncService } from './bidirectional-sync.service.js';
import { UnauthorizedError } from '../../utils/errors.js';

const inboundBatchSchema = z.object({
  peerEnv: z.string().trim().min(1).max(40).default('staging'),
  mode: z.enum(['DRY_RUN', 'APPLY']).default('DRY_RUN'),
  events: z
    .array(
      z.object({
        eventId: z.string().trim().min(3).max(120),
        sourceEnv: z.string().trim().min(1).max(40),
        entityType: z.enum(['USER_PROFILE', 'USER_ROLE', 'TEACHER_APPLICATION', 'LEARNING_PROGRESS']),
        entityId: z.string().trim().min(1).max(120),
        opType: z.enum(['UPSERT', 'SOFT_DELETE']).default('UPSERT'),
        baseVersion: z.number().int().min(0),
        newVersion: z.number().int().min(1),
        payload: z.record(z.unknown()),
        createdAt: z.string().trim().min(1),
      })
    )
    .max(200),
});

const resolveConflictSchema = z.object({
  resolution: z.enum(['RESOLVED_LOCAL', 'RESOLVED_REMOTE', 'RESOLVED_MERGED']),
  mergedFields: z.record(z.unknown()).optional(),
});

export class SyncController {
  async status(req: Request, res: Response, next: NextFunction) {
    try {
      const peerEnv = typeof req.query.peerEnv === 'string' ? req.query.peerEnv : 'staging';
      const data = await bidirectionalSyncService.getSyncOverview(peerEnv);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  async outbox(req: Request, res: Response, next: NextFunction) {
    try {
      const limit = Number(req.query.limit || 50);
      const events = await bidirectionalSyncService.listPendingOutboxEvents(limit);
      return res.status(200).json({ success: true, data: { events } });
    } catch (error) {
      return next(error);
    }
  }

  async processInbound(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = inboundBatchSchema.parse(req.body);
      const result = await bidirectionalSyncService.processInboundBatch({
        peerEnv: parsed.peerEnv,
        mode: parsed.mode,
        events: parsed.events,
        actorUserId: req.user?.id ?? null,
      });
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  async resolveConflict(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user?.id) throw new UnauthorizedError('請先登入');
      const parsed = resolveConflictSchema.parse(req.body);
      const result = await bidirectionalSyncService.resolveConflict({
        conflictId: req.params.id,
        resolution: parsed.resolution,
        mergedFields: parsed.mergedFields,
        actorUserId: req.user.id,
      });
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }
}

export const syncController = new SyncController();
