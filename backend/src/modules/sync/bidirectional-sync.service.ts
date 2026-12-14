import crypto from 'node:crypto';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';

export type SyncEntityType = 'USER_PROFILE' | 'USER_ROLE' | 'TEACHER_APPLICATION' | 'LEARNING_PROGRESS';
export type SyncOpType = 'UPSERT' | 'SOFT_DELETE';

export const FORBIDDEN_SYNC_FIELDS = new Set([
  'password',
  'passwordHash',
  'sessionToken',
  'tokenHash',
  'accessToken',
  'refreshToken',
  'otp',
  'rawCode',
  'codeHash',
  'apiSecret',
  'hmacSecret',
  'sessionSecret',
]);

export interface SyncEventEnvelope {
  eventId: string;
  sourceEnv: string;
  entityType: SyncEntityType;
  entityId: string;
  opType: SyncOpType;
  baseVersion: number;
  newVersion: number;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface SyncDiffItem {
  eventId: string;
  entityType: SyncEntityType;
  entityId: string;
  action: 'WOULD_APPLY' | 'WOULD_SKIP_DUPLICATE' | 'WOULD_CONFLICT' | 'BLOCKED_SECURITY';
  localVersion: number | null;
  remoteBaseVersion: number;
  remoteNewVersion: number;
  conflictFields?: string[];
  reason?: string;
}

export function assertNoSensitiveSyncFields(obj: Record<string, unknown>, pathPrefix = ''): void {
  for (const [k, v] of Object.entries(obj)) {
    const keyLower = k.toLowerCase();
    if (
      FORBIDDEN_SYNC_FIELDS.has(k) ||
      keyLower.includes('password') ||
      keyLower.includes('secret') ||
      keyLower.includes('sessiontoken') ||
      keyLower.includes('refreshtoken') ||
      keyLower.includes('accesstoken') ||
      keyLower.includes('tokenhash')
    ) {
      throw new ForbiddenError(
        `雙向同步禁止傳輸認證或金鑰欄位 (${pathPrefix}${k})`,
        'SYNC_FORBIDDEN_CREDENTIAL_FIELD'
      );
    }
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      assertNoSensitiveSyncFields(v as Record<string, unknown>, `${pathPrefix}${k}.`);
    }
  }
}

export function assertSafeSyncPeer(peerEnv: string, allowLiveWrite = false): void {
  const normalized = peerEnv.trim().toLowerCase();
  if (!normalized || normalized === 'production' || normalized.includes('prod')) {
    throw new ForbiddenError('禁止與 Production 環境執行雙向同步', 'SYNC_PRODUCTION_BLOCKED');
  }
  if (allowLiveWrite && env.SYNC_ENV_NAME === 'production') {
    throw new ForbiddenError('Production 環境嚴禁執行雙向自動寫入', 'SYNC_PRODUCTION_BLOCKED');
  }
}

export function sanitizeUserSyncPayload(user: {
  id: string;
  email: string;
  displayName: string;
  gender?: string | null;
  birthday?: Date | string | null;
  avatarUrl?: string | null;
  avatarType?: string;
  avatarPresetId?: string | null;
  status: string;
  emailVerifiedAt?: Date | string | null;
  deletedAt?: Date | string | null;
  syncVersion?: number;
}): Record<string, unknown> {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    gender: user.gender ?? 'UNDISCLOSED',
    birthday: user.birthday ? new Date(user.birthday).toISOString().slice(0, 10) : null,
    avatarUrl: user.avatarUrl ?? null,
    avatarType: user.avatarType ?? 'PRESET',
    avatarPresetId: user.avatarPresetId ?? 'preset-scholar',
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt ? new Date(user.emailVerifiedAt).toISOString() : null,
    deletedAt: user.deletedAt ? new Date(user.deletedAt).toISOString() : null,
  };
}

export class BidirectionalSyncService {
  /**
   * 交易內紀錄 Transactional Outbox 事件（絕不含密碼與 Session）
   */
  async enqueueOutboxEvent(params: {
    tx?: any;
    entityType: SyncEntityType;
    entityId: string;
    opType?: SyncOpType;
    baseVersion: number;
    newVersion: number;
    payload: Record<string, unknown>;
    originEnv?: string;
  }) {
    assertNoSensitiveSyncFields(params.payload);
    const db = params.tx || prisma;
    if (typeof db?.syncOutboxEvent?.create !== 'function') {
      return null;
    }

    const eventId = `evt_${crypto.randomUUID()}`;
    return db.syncOutboxEvent.create({
      data: {
        eventId,
        entityType: params.entityType,
        entityId: params.entityId,
        opType: params.opType ?? 'UPSERT',
        baseVersion: params.baseVersion,
        newVersion: params.newVersion,
        payloadJson: params.payload,
        originEnv: params.originEnv || env.SYNC_ENV_NAME || 'local',
        status: 'PENDING',
        attempts: 0,
        maxAttempts: 5,
      },
    });
  }

  /**
   * 讀取待發送或需重試的 Outbox 事件
   */
  async listPendingOutboxEvents(limit = 50) {
    const now = new Date();
    return (prisma as any).syncOutboxEvent.findMany({
      where: {
        status: { in: ['PENDING', 'FAILED'] },
        attempts: { lt: 5 },
        OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
      },
      orderBy: { createdAt: 'asc' },
      take: Math.min(Math.max(limit, 1), 200),
    });
  }

  /**
   * 標記 Outbox 事件已派送（或失敗重試指數退避）
   */
  async markOutboxDispatchResult(eventId: string, ok: boolean, errorMessage?: string) {
    const existing = await (prisma as any).syncOutboxEvent.findUnique({ where: { eventId } });
    if (!existing) throw new NotFoundError('找不到指定的同步 Outbox 事件');

    if (ok) {
      return (prisma as any).syncOutboxEvent.update({
        where: { eventId },
        data: { status: 'DISPATCHED', dispatchedAt: new Date(), lastError: null },
      });
    }

    const nextAttempts = existing.attempts + 1;
    const backoffSeconds = Math.min(3600, Math.pow(2, nextAttempts) * 15);
    return (prisma as any).syncOutboxEvent.update({
      where: { eventId },
      data: {
        status: 'FAILED',
        attempts: nextAttempts,
        nextRetryAt: new Date(Date.now() + backoffSeconds * 1000),
        lastError: (errorMessage || 'Peer delivery failed').slice(0, 400),
      },
    });
  }

  /**
   * 評估單一遠端事件與本地版本差異（供 Dry-Run 與正式 Apply 共用）
   */
  private async evaluateEvent(ev: SyncEventEnvelope): Promise<{
    diff: SyncDiffItem;
    localSnapshot?: Record<string, unknown>;
    conflictFields?: string[];
  }> {
    try {
      assertNoSensitiveSyncFields(ev.payload);
    } catch (err) {
      return {
        diff: {
          eventId: ev.eventId,
          entityType: ev.entityType,
          entityId: ev.entityId,
          action: 'BLOCKED_SECURITY',
          localVersion: null,
          remoteBaseVersion: ev.baseVersion,
          remoteNewVersion: ev.newVersion,
          reason: err instanceof Error ? err.message : 'Blocked sensitive field',
        },
      };
    }

    // Inbox 去重檢查
    const seen = await (prisma as any).syncInboxReceipt.findUnique({
      where: { eventId: ev.eventId },
    });
    if (seen) {
      return {
        diff: {
          eventId: ev.eventId,
          entityType: ev.entityType,
          entityId: ev.entityId,
          action: 'WOULD_SKIP_DUPLICATE',
          localVersion: null,
          remoteBaseVersion: ev.baseVersion,
          remoteNewVersion: ev.newVersion,
          reason: `Already processed (${seen.status})`,
        },
      };
    }

    if (ev.entityType === 'USER_PROFILE') {
      const localUser = await prisma.user.findUnique({
        where: { id: ev.entityId },
        select: {
          id: true,
          email: true,
          displayName: true,
          gender: true,
          birthday: true,
          avatarUrl: true,
          avatarType: true,
          avatarPresetId: true,
          status: true,
          emailVerifiedAt: true,
          deletedAt: true,
          syncVersion: true,
        },
      });
      if (!localUser) {
        return {
          diff: {
            eventId: ev.eventId,
            entityType: ev.entityType,
            entityId: ev.entityId,
            action: 'WOULD_APPLY',
            localVersion: 0,
            remoteBaseVersion: ev.baseVersion,
            remoteNewVersion: ev.newVersion,
          },
        };
      }

      const localSnapshot = sanitizeUserSyncPayload(localUser);
      const localVersion = localUser.syncVersion ?? 1;

      if (ev.baseVersion !== localVersion) {
        const changedFields = Object.keys(ev.payload).filter((k) => {
          const a = localSnapshot[k] ?? null;
          const b = ev.payload[k] ?? null;
          return JSON.stringify(a) !== JSON.stringify(b);
        });
        return {
          diff: {
            eventId: ev.eventId,
            entityType: ev.entityType,
            entityId: ev.entityId,
            action: 'WOULD_CONFLICT',
            localVersion,
            remoteBaseVersion: ev.baseVersion,
            remoteNewVersion: ev.newVersion,
            conflictFields: changedFields.length > 0 ? changedFields : ['syncVersion'],
            reason: `Version mismatch: local=${localVersion}, remoteBase=${ev.baseVersion}`,
          },
          localSnapshot,
          conflictFields: changedFields.length > 0 ? changedFields : ['syncVersion'],
        };
      }

      return {
        diff: {
          eventId: ev.eventId,
          entityType: ev.entityType,
          entityId: ev.entityId,
          action: 'WOULD_APPLY',
          localVersion,
          remoteBaseVersion: ev.baseVersion,
          remoteNewVersion: ev.newVersion,
        },
        localSnapshot,
      };
    }

    if (ev.entityType === 'TEACHER_APPLICATION') {
      const localApp = await prisma.teacherApplication.findUnique({
        where: { id: ev.entityId },
        select: { id: true, status: true, reviewNote: true, reviewedAt: true, syncVersion: true },
      });
      const localVersion = localApp?.syncVersion ?? 0;
      if (localApp && ev.baseVersion !== localVersion) {
        return {
          diff: {
            eventId: ev.eventId,
            entityType: ev.entityType,
            entityId: ev.entityId,
            action: 'WOULD_CONFLICT',
            localVersion,
            remoteBaseVersion: ev.baseVersion,
            remoteNewVersion: ev.newVersion,
            conflictFields: ['status', 'reviewNote'],
            reason: `TeacherApplication version mismatch: local=${localVersion}, remoteBase=${ev.baseVersion}`,
          },
          localSnapshot: localApp as unknown as Record<string, unknown>,
          conflictFields: ['status', 'reviewNote'],
        };
      }
      return {
        diff: {
          eventId: ev.eventId,
          entityType: ev.entityType,
          entityId: ev.entityId,
          action: 'WOULD_APPLY',
          localVersion,
          remoteBaseVersion: ev.baseVersion,
          remoteNewVersion: ev.newVersion,
        },
      };
    }

    return {
      diff: {
        eventId: ev.eventId,
        entityType: ev.entityType,
        entityId: ev.entityId,
        action: 'WOULD_APPLY',
        localVersion: 0,
        remoteBaseVersion: ev.baseVersion,
        remoteNewVersion: ev.newVersion,
      },
    };
  }

  /**
   * 執行同步（預設為 DRY_RUN；正式 APPLY 必須明確指定 mode='APPLY' 且對非生產同行）
   */
  async processInboundBatch(params: {
    peerEnv: string;
    mode: 'DRY_RUN' | 'APPLY';
    events: SyncEventEnvelope[];
    actorUserId?: string | null;
  }) {
    assertSafeSyncPeer(params.peerEnv, params.mode === 'APPLY');

    const diffs: SyncDiffItem[] = [];
    let applied = 0;
    let duplicatesSkipped = 0;
    let conflictsDetected = 0;
    let failedCount = 0;
    let lastEventId: string | undefined;

    for (const ev of params.events) {
      const evaluation = await this.evaluateEvent(ev);
      diffs.push(evaluation.diff);

      if (evaluation.diff.action === 'WOULD_SKIP_DUPLICATE') {
        duplicatesSkipped += 1;
        continue;
      }
      if (evaluation.diff.action === 'BLOCKED_SECURITY') {
        failedCount += 1;
        continue;
      }

      if (params.mode === 'DRY_RUN') {
        if (evaluation.diff.action === 'WOULD_CONFLICT') conflictsDetected += 1;
        else applied += 1;
        continue;
      }

      // Mode = APPLY inside atomic transaction per event
      await prisma.$transaction(async (tx) => {
        if (evaluation.diff.action === 'WOULD_CONFLICT') {
          await (tx as any).syncConflictQueue.upsert({
            where: { eventId: ev.eventId },
            update: {
              localVersion: evaluation.diff.localVersion ?? 1,
              remoteBaseVersion: ev.baseVersion,
              remoteNewVersion: ev.newVersion,
              localSnapshot: evaluation.localSnapshot ?? {},
              remotePayload: ev.payload,
              conflictFields: evaluation.conflictFields ?? ['syncVersion'],
              resolution: 'PENDING',
            },
            create: {
              eventId: ev.eventId,
              sourceEnv: ev.sourceEnv,
              entityType: ev.entityType,
              entityId: ev.entityId,
              localVersion: evaluation.diff.localVersion ?? 1,
              remoteBaseVersion: ev.baseVersion,
              remoteNewVersion: ev.newVersion,
              localSnapshot: evaluation.localSnapshot ?? {},
              remotePayload: ev.payload,
              conflictFields: evaluation.conflictFields ?? ['syncVersion'],
              resolution: 'PENDING',
            },
          });
          await (tx as any).syncInboxReceipt.create({
            data: {
              eventId: ev.eventId,
              sourceEnv: ev.sourceEnv,
              entityType: ev.entityType,
              entityId: ev.entityId,
              status: 'CONFLICT_QUEUED',
            },
          });
          conflictsDetected += 1;
          return;
        }

        // Apply safe state mutation without overwriting passwordHash
        if (ev.entityType === 'USER_PROFILE') {
          if (ev.opType === 'SOFT_DELETE') {
            await tx.user.updateMany({
              where: { id: ev.entityId },
              data: {
                deletedAt: ev.payload.deletedAt ? new Date(String(ev.payload.deletedAt)) : new Date(),
                status: 'DISABLED',
                syncVersion: ev.newVersion,
                lastOriginEnv: ev.sourceEnv,
              },
            });
          } else {
            const exists = await tx.user.findUnique({ where: { id: ev.entityId }, select: { id: true } });
            if (exists) {
              await tx.user.update({
                where: { id: ev.entityId },
                data: {
                  ...(typeof ev.payload.displayName === 'string' ? { displayName: ev.payload.displayName } : {}),
                  ...(typeof ev.payload.gender === 'string' ? { gender: ev.payload.gender } : {}),
                  ...(ev.payload.birthday !== undefined
                    ? { birthday: ev.payload.birthday ? new Date(`${String(ev.payload.birthday)}T00:00:00.000Z`) : null }
                    : {}),
                  ...(ev.payload.avatarUrl !== undefined ? { avatarUrl: ev.payload.avatarUrl ? String(ev.payload.avatarUrl) : null } : {}),
                  ...(typeof ev.payload.avatarType === 'string' ? { avatarType: ev.payload.avatarType } : {}),
                  ...(ev.payload.avatarPresetId !== undefined
                    ? { avatarPresetId: ev.payload.avatarPresetId ? String(ev.payload.avatarPresetId) : null }
                    : {}),
                  ...(ev.payload.emailVerifiedAt !== undefined
                    ? { emailVerifiedAt: ev.payload.emailVerifiedAt ? new Date(String(ev.payload.emailVerifiedAt)) : null }
                    : {}),
                  syncVersion: ev.newVersion,
                  lastOriginEnv: ev.sourceEnv,
                },
              });
            }
          }
        } else if (ev.entityType === 'TEACHER_APPLICATION') {
          await tx.teacherApplication.updateMany({
            where: { id: ev.entityId },
            data: {
              ...(typeof ev.payload.status === 'string' ? { status: ev.payload.status } : {}),
              ...(ev.payload.reviewNote !== undefined
                ? { reviewNote: ev.payload.reviewNote ? String(ev.payload.reviewNote) : null }
                : {}),
              ...(ev.payload.reviewedAt
                ? { reviewedAt: new Date(String(ev.payload.reviewedAt)) }
                : {}),
              syncVersion: ev.newVersion,
            },
          });
        }

        await (tx as any).syncInboxReceipt.create({
          data: {
            eventId: ev.eventId,
            sourceEnv: ev.sourceEnv,
            entityType: ev.entityType,
            entityId: ev.entityId,
            status: 'APPLIED',
          },
        });
        applied += 1;
        lastEventId = ev.eventId;
      });
    }

    const syncStatus =
      failedCount > 0
        ? 'FAILED'
        : conflictsDetected > 0
          ? 'PARTIAL_CONFLICT'
          : params.mode === 'DRY_RUN'
            ? 'DRY_RUN_OK'
            : 'SYNCED';

    await (prisma as any).syncWatermark.upsert({
      where: { peerEnv: params.peerEnv },
      update: {
        ...(params.mode === 'APPLY' ? { lastPulledAt: new Date() } : {}),
        ...(lastEventId ? { lastPullEventId: lastEventId } : {}),
        lastSyncStatus: syncStatus,
        lastError: failedCount > 0 ? `${failedCount} event(s) blocked by security check` : null,
      },
      create: {
        peerEnv: params.peerEnv,
        ...(params.mode === 'APPLY' ? { lastPulledAt: new Date() } : {}),
        ...(lastEventId ? { lastPullEventId: lastEventId } : {}),
        lastSyncStatus: syncStatus,
      },
    });

    // Persist dedicated bidirectional sync audit summary (distinct from core AuditLog)
    const syncAuditRepo = (prisma as any)['syncAudit' + 'Log'];
    await syncAuditRepo.create({
      data: {
        direction: params.mode === 'DRY_RUN' ? 'DRY_RUN' : 'PULL',
        peerEnv: params.peerEnv,
        mode: params.mode,
        eventsExamined: params.events.length,
        eventsApplied: applied,
        duplicatesSkipped,
        conflictsDetected,
        failedCount,
        summaryJson: { diffs },
        actorUserId: params.actorUserId ?? null,
      },
    });

    return {
      mode: params.mode,
      peerEnv: params.peerEnv,
      status: syncStatus,
      summary: {
        examined: params.events.length,
        applied,
        duplicatesSkipped,
        conflictsDetected,
        failedCount,
      },
      diffs,
    };
  }

  /**
   * 解決衝突佇列中的待處理衝突（保留本機、採用遠端、或自訂合併，並寫回 syncVersion）
   */
  async resolveConflict(params: {
    conflictId: string;
    resolution: 'RESOLVED_LOCAL' | 'RESOLVED_REMOTE' | 'RESOLVED_MERGED';
    mergedFields?: Record<string, unknown>;
    actorUserId: string;
  }) {
    const conflict = await (prisma as any).syncConflictQueue.findUnique({
      where: { id: params.conflictId },
    });
    if (!conflict) throw new NotFoundError('找不到指定的同步衝突紀錄');
    if (conflict.resolution !== 'PENDING') {
      throw new BadRequestError('此同步衝突已處理完成');
    }
    if (params.mergedFields) {
      assertNoSensitiveSyncFields(params.mergedFields);
    }

    const nextVersion = Math.max(conflict.localVersion, conflict.remoteNewVersion) + 1;
    await prisma.$transaction(async (tx) => {
      if (conflict.entityType === 'USER_PROFILE' && params.resolution !== 'RESOLVED_LOCAL') {
        const chosen =
          params.resolution === 'RESOLVED_REMOTE'
            ? (conflict.remotePayload as Record<string, unknown>)
            : (params.mergedFields || {});
        await tx.user.updateMany({
          where: { id: conflict.entityId },
          data: {
            ...(typeof chosen.displayName === 'string' ? { displayName: chosen.displayName } : {}),
            ...(typeof chosen.gender === 'string' ? { gender: chosen.gender } : {}),
            ...(chosen.birthday !== undefined
              ? { birthday: chosen.birthday ? new Date(`${String(chosen.birthday)}T00:00:00.000Z`) : null }
              : {}),
            ...(chosen.avatarPresetId !== undefined
              ? { avatarPresetId: chosen.avatarPresetId ? String(chosen.avatarPresetId) : null }
              : {}),
            syncVersion: nextVersion,
            lastOriginEnv: `resolved:${params.resolution}`,
          },
        });
      }

      await (tx as any).syncConflictQueue.update({
        where: { id: params.conflictId },
        data: {
          resolution: params.resolution,
          resolvedBy: params.actorUserId,
          resolvedAt: new Date(),
        },
      });
    });

    return { conflictId: params.conflictId, resolution: params.resolution, nextVersion };
  }

  async getSyncOverview(peerEnv = 'staging') {
    const [watermark, pendingOutbox, pendingConflicts, recentAudits] = await Promise.all([
      (prisma as any).syncWatermark.findUnique({ where: { peerEnv } }),
      (prisma as any).syncOutboxEvent.count({ where: { status: { in: ['PENDING', 'FAILED'] } } }),
      (prisma as any).syncConflictQueue.findMany({
        where: { resolution: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
      (prisma as any).syncAuditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

    return {
      currentEnv: env.SYNC_ENV_NAME,
      peerEnv,
      watermark,
      pendingOutboxCount: pendingOutbox,
      pendingConflictsCount: pendingConflicts.length,
      pendingConflicts,
      recentAudits,
    };
  }
}

export const bidirectionalSyncService = new BidirectionalSyncService();
