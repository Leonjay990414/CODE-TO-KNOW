import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors.js';
import { logAuditEvent } from '../../utils/audit.js';

export interface UpsertAnnotationInput {
  assetKey: string;
  pageNumber: number;
  annotationsJson: unknown[];
  personalNote?: string | null;
  readingPage: number;
  bookmarked: boolean;
}

export interface UpsertChecklistInput {
  taskNumber: number;
  itemKey: string;
  isChecked: boolean;
  note?: string | null;
}

export interface CreateAdminResourceInput {
  resourceKey: string;
  domain: 'THEORY' | 'PRACTICAL';
  subjectCode?: string | null;
  taskNumber?: number | null;
  title: string;
  category:
    | 'OFFICIAL_PDF'
    | 'HANDOUT_PDF'
    | 'THEORY_AUDIO'
    | 'PRACTICAL_AUDIO'
    | 'STARTER_ZIP'
    | 'GUIDE_IMAGE'
    | 'CHECKLIST_ITEM';
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  versionTag?: string | null;
  isActive: boolean;
  storageKey?: string | null;
  notes?: string | null;
}

export interface UpdateAdminResourceInput {
  title?: string;
  subjectCode?: string | null;
  taskNumber?: number | null;
  versionTag?: string | null;
  isActive?: boolean;
  storageKey?: string | null;
  notes?: string | null;
}

export class ResourceSyncService {
  async getUserResourceState(userId: string) {
    const [annotations, checklists] = await Promise.all([
      prisma.userResourceAnnotation.findMany({
        where: { userId },
        orderBy: [{ assetKey: 'asc' }, { pageNumber: 'asc' }],
      }),
      prisma.userPracticalChecklist.findMany({
        where: { userId },
        orderBy: [{ taskNumber: 'asc' }, { itemKey: 'asc' }],
      }),
    ]);

    return {
      annotations,
      checklists,
    };
  }

  async upsertAnnotation(userId: string, input: UpsertAnnotationInput) {
    const annotationsPayload = input.annotationsJson as Prisma.InputJsonValue;
    return prisma.userResourceAnnotation.upsert({
      where: {
        userId_assetKey_pageNumber: {
          userId,
          assetKey: input.assetKey,
          pageNumber: input.pageNumber,
        },
      },
      update: {
        annotationsJson: annotationsPayload,
        ...(input.personalNote !== undefined ? { personalNote: input.personalNote } : {}),
        readingPage: input.readingPage,
        bookmarked: input.bookmarked,
      },
      create: {
        userId,
        assetKey: input.assetKey,
        pageNumber: input.pageNumber,
        annotationsJson: annotationsPayload,
        personalNote: input.personalNote ?? null,
        readingPage: input.readingPage,
        bookmarked: input.bookmarked,
      },
    });
  }

  async clearAssetAnnotations(userId: string, assetKey: string, pageNumber?: number) {
    const result = await prisma.userResourceAnnotation.deleteMany({
      where: {
        userId,
        assetKey,
        ...(typeof pageNumber === 'number' && !Number.isNaN(pageNumber) ? { pageNumber } : {}),
      },
    });
    return { deletedCount: result.count, assetKey, pageNumber: pageNumber ?? null };
  }

  async upsertChecklistItem(userId: string, input: UpsertChecklistInput) {
    return prisma.userPracticalChecklist.upsert({
      where: {
        userId_taskNumber_itemKey: {
          userId,
          taskNumber: input.taskNumber,
          itemKey: input.itemKey,
        },
      },
      update: {
        isChecked: input.isChecked,
        ...(input.note !== undefined ? { note: input.note } : {}),
      },
      create: {
        userId,
        taskNumber: input.taskNumber,
        itemKey: input.itemKey,
        isChecked: input.isChecked,
        note: input.note ?? null,
      },
    });
  }

  /**
   * 合併訪客本地學習紀錄至已登入帳號（嚴格只補齊雲端尚未存在的紀錄，不覆蓋既有雲端紀錄）。
   */
  async mergeGuestState(
    userId: string,
    payload: { annotations: UpsertAnnotationInput[]; checklists: UpsertChecklistInput[] }
  ) {
    return prisma.$transaction(async (tx) => {
      const [existingAnnotations, existingChecklists] = await Promise.all([
        tx.userResourceAnnotation.findMany({ where: { userId } }),
        tx.userPracticalChecklist.findMany({ where: { userId } }),
      ]);

      const annotationKeySet = new Set(
        existingAnnotations.map((a) => `${a.assetKey}::${a.pageNumber}`)
      );
      const checklistKeySet = new Set(
        existingChecklists.map((c) => `${c.taskNumber}::${c.itemKey}`)
      );

      let mergedAnnotations = 0;
      let skippedExistingAnnotations = 0;
      let mergedChecklists = 0;
      let skippedExistingChecklists = 0;

      for (const ann of payload.annotations) {
        const key = `${ann.assetKey}::${ann.pageNumber}`;
        if (annotationKeySet.has(key)) {
          skippedExistingAnnotations += 1;
          continue;
        }
        annotationKeySet.add(key);
        await tx.userResourceAnnotation.create({
          data: {
            userId,
            assetKey: ann.assetKey,
            pageNumber: ann.pageNumber,
            annotationsJson: ann.annotationsJson as Prisma.InputJsonValue,
            personalNote: ann.personalNote ?? null,
            readingPage: ann.readingPage,
            bookmarked: ann.bookmarked,
          },
        });
        mergedAnnotations += 1;
      }

      for (const chk of payload.checklists) {
        const key = `${chk.taskNumber}::${chk.itemKey}`;
        if (checklistKeySet.has(key)) {
          skippedExistingChecklists += 1;
          continue;
        }
        checklistKeySet.add(key);
        await tx.userPracticalChecklist.create({
          data: {
            userId,
            taskNumber: chk.taskNumber,
            itemKey: chk.itemKey,
            isChecked: chk.isChecked,
            note: chk.note ?? null,
          },
        });
        mergedChecklists += 1;
      }

      return {
        mergedAnnotations,
        skippedExistingAnnotations,
        mergedChecklists,
        skippedExistingChecklists,
      };
    });
  }

  async listAdminResources() {
    return prisma.adminManagedResource.findMany({
      orderBy: [{ updatedAt: 'desc' }, { title: 'asc' }],
    });
  }

  async createAdminResource(
    actorId: string,
    input: CreateAdminResourceInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.adminManagedResource.findUnique({
      where: { resourceKey: input.resourceKey },
    });
    if (existing) {
      throw new ConflictError(`資源代碼已存在：${input.resourceKey}`, 'RESOURCE_KEY_EXISTS');
    }

    return prisma.$transaction(async (tx) => {
      const row = await tx.adminManagedResource.create({
        data: {
          resourceKey: input.resourceKey,
          domain: input.domain,
          subjectCode: input.subjectCode ?? null,
          taskNumber: input.taskNumber ?? null,
          title: input.title,
          category: input.category,
          fileName: input.fileName,
          mimeType: input.mimeType,
          fileSizeBytes: input.fileSizeBytes,
          versionTag: input.versionTag ?? null,
          isActive: input.isActive,
          storageKey: input.storageKey ?? null,
          notes: input.notes ?? null,
          updatedById: actorId,
        },
      });

      await logAuditEvent(
        {
          userId: actorId,
          action: 'ADMIN_RESOURCE_CREATED',
          ipAddress: ipAddress || null,
          userAgent: userAgent ? userAgent.slice(0, 200) : null,
          details: {
            resourceId: row.id,
            resourceKey: row.resourceKey,
            domain: row.domain,
            category: row.category,
            isActive: row.isActive,
          },
        },
        tx
      );

      return row;
    });
  }

  async updateAdminResource(
    actorId: string,
    id: string,
    input: UpdateAdminResourceInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestError('至少需提供一項更新欄位', 'EMPTY_UPDATE_PAYLOAD');
    }
    const existing = await prisma.adminManagedResource.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('找不到指定的數位教材資源項目', 'ADMIN_RESOURCE_NOT_FOUND');
    }

    return prisma.$transaction(async (tx) => {
      const row = await tx.adminManagedResource.update({
        where: { id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.subjectCode !== undefined ? { subjectCode: input.subjectCode } : {}),
          ...(input.taskNumber !== undefined ? { taskNumber: input.taskNumber } : {}),
          ...(input.versionTag !== undefined ? { versionTag: input.versionTag } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.storageKey !== undefined ? { storageKey: input.storageKey } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
          updatedById: actorId,
        },
      });

      await logAuditEvent(
        {
          userId: actorId,
          action: 'ADMIN_RESOURCE_UPDATED',
          ipAddress: ipAddress || null,
          userAgent: userAgent ? userAgent.slice(0, 200) : null,
          details: {
            resourceId: row.id,
            resourceKey: row.resourceKey,
            isActive: row.isActive,
          },
        },
        tx
      );

      return row;
    });
  }
}

export const resourceSyncService = new ResourceSyncService();
