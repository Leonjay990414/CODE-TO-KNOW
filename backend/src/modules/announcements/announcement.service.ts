import { prisma } from '../../config/database.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';
import { logAuditEvent } from '../../utils/audit.js';
import {
  CreateAnnouncementInput,
  ListAnnouncementsQuery,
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
      where.OR = [{ expiresAt: null }, { expiresAt: { gt: new Date() } }];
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
        publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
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

    return updated;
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
}

export const announcementService = new AnnouncementService();
