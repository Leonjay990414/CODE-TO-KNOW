import { prisma } from '../../config/database.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';
import { logAuditEvent } from '../../utils/audit.js';
import { persistentEmailService } from '../../services/persistent-email.service.js';
import { adminExtendedService } from '../admin/admin-extended.service.js';
import {
  CreateAnnouncementInput,
  ListAnnouncementsQuery,
  RecordGamePlaySessionInput,
  UpdateAnnouncementInput,
} from './announcement.schema.js';

export class AnnouncementService {
  async listAnnouncements(query: ListAnnouncementsQuery, isAdmin: boolean) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (isAdmin && query.includeAll === 'true') {
      if (query.status) {
        where.status = query.status;
      }
    } else {
      where.status = 'PUBLISHED';
      where.AND = [
        { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
        { OR: [{ scheduledAt: null }, { scheduledAt: { lte: new Date() } }] },
      ];
    }

    if (query.category) {
      where.category = query.category;
    }
    if (query.targetRole) {
      where.targetRole = query.targetRole;
    }

    const [announcements, total] = await Promise.all([
      prisma.announcement.findMany({
        where,
        orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
        include: {
          author: {
            select: { id: true, displayName: true },
          },
        },
      }),
      prisma.announcement.count({ where }),
    ]);

    return {
      announcements,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async createAnnouncement(
    authorId: string,
    input: CreateAnnouncementInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const announcement = await prisma.announcement.create({
      data: {
        title: input.title,
        content: input.content,
        category: input.category,
        targetRole: input.targetRole,
        status: input.status,
        isPinned: input.isPinned,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        classId: input.classId || null,
        authorId,
      },
      include: {
        author: { select: { id: true, displayName: true } },
      },
    });

    await logAuditEvent({
      action: 'ANNOUNCEMENT_CREATED',
      userId: authorId,
      details: {
        announcementId: announcement.id,
        status: announcement.status,
        category: announcement.category,
        targetRole: announcement.targetRole,
      },
      ipAddress,
      userAgent,
    });

    if (announcement.status === 'PUBLISHED') {
      await this.dispatchAnnouncementNotifications(announcement);
    }

    return announcement;
  }

  async updateAnnouncement(
    id: string,
    actorId: string,
    input: UpdateAnnouncementInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestError('至少需提供一個更新欄位', 'EMPTY_UPDATE_PAYLOAD');
    }

    const existing = await prisma.announcement.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('找不到指定的平台公告', 'ANNOUNCEMENT_NOT_FOUND');
    }

    const nextStatus = input.status ?? existing.status;
    const publishedAt =
      nextStatus === 'PUBLISHED' && !existing.publishedAt ? new Date() : existing.publishedAt;

    const updated = await prisma.announcement.update({
      where: { id },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.content !== undefined ? { content: input.content } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.targetRole !== undefined ? { targetRole: input.targetRole } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
        ...(input.scheduledAt !== undefined
          ? { scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null }
          : {}),
        ...(input.expiresAt !== undefined
          ? { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }
          : {}),
        publishedAt,
      },
      include: {
        author: { select: { id: true, displayName: true } },
      },
    });

    await logAuditEvent({
      action: 'ANNOUNCEMENT_UPDATED',
      userId: actorId,
      details: {
        announcementId: updated.id,
        previousStatus: existing.status,
        nextStatus: updated.status,
        isPinned: updated.isPinned,
      },
      ipAddress,
      userAgent,
    });

    if (existing.status !== 'PUBLISHED' && updated.status === 'PUBLISHED') {
      await this.dispatchAnnouncementNotifications(updated);
    }

    return updated;
  }

  private async dispatchAnnouncementNotifications(announcement: {
    id: string;
    title: string;
    content: string;
    category: string;
    targetRole: string;
  }) {
    try {
      const roleFilter =
        announcement.targetRole && announcement.targetRole !== 'ALL'
          ? { roles: { some: { role: { name: announcement.targetRole } } } }
          : {};

      const recipients = await prisma.user.findMany({
        where: {
          status: 'ACTIVE',
          deletedAt: null,
          ...roleFilter,
        },
        select: { id: true, email: true, displayName: true },
        take: 50, // Bounded fan-out to protect free Gmail daily quota
      });

      const summary = announcement.content.replace(/[\r\n]+/g, ' ').trim().slice(0, 240);
      for (const recipient of recipients) {
        await persistentEmailService.notifySafely({
          userId: recipient.id,
          recipientEmail: recipient.email,
          templateCode: 'SYSTEM_ANNOUNCEMENT',
          subject: `[碼上學 CODE TO KNOW] 公告：${announcement.title.slice(0, 100)}`,
          persistedPayload: {
            displayName: recipient.displayName,
            title: announcement.title.slice(0, 120),
            summary,
            category: announcement.category,
          },
          referenceType: 'ANNOUNCEMENT',
          referenceId: announcement.id,
          dedupeKey: `ann:${announcement.id}:${recipient.id}`,
        });
      }
    } catch {
      // Non-fatal: announcement persistence must never fail due to notification fan-out
    }
  }

  async deleteAnnouncement(
    id: string,
    actorId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.announcement.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('找不到指定的平台公告', 'ANNOUNCEMENT_NOT_FOUND');
    }

    await prisma.announcement.delete({ where: { id } });

    await logAuditEvent({
      action: 'ANNOUNCEMENT_DELETED',
      userId: actorId,
      details: {
        announcementId: id,
        title: existing.title,
      },
      ipAddress,
      userAgent,
    });

    return { id };
  }

  async getPublicGameConfigs() {
    return adminExtendedService.getPublicGameConfigs();
  }

  async recordGameSession(userId: string | null, input: RecordGamePlaySessionInput) {
    const config = await prisma.gameConfigSetting.findUnique({
      where: { gameType: input.gameType },
    });

    if (config && !config.isEnabled) {
      throw new BadRequestError('此教育訓練遊戲目前由管理員設定為暫停開放狀態', 'GAME_DISABLED');
    }

    const session = await prisma.gamePlaySession.create({
      data: {
        userId: userId || null,
        gameType: input.gameType,
        level: input.level,
        score: input.score,
        accuracyPct: input.accuracyPct ?? null,
        durationSeconds: input.durationSeconds,
        completed: input.completed,
      },
    });

    return { session };
  }
}

export const announcementService = new AnnouncementService();
