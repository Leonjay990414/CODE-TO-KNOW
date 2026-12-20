import { prisma } from '../../config/database.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors.js';
import { logAuditEvent, sanitizeAuditDetails } from '../../utils/audit.js';
import { recordSecurityEventSafely } from '../../utils/security-events.js';
import { isOfficialProtectedQuestion } from './admin-extended.service.js';
import { persistentEmailService } from '../../services/persistent-email.service.js';
import {
  CLOSED_CASE_RETENTION_DAYS,
  getTeacherDocumentStorage,
} from '../../services/teacher-document-storage.service.js';
import { appendTeacherReviewLogSafely } from '../teachers/teacher.service.js';
import {
  MAX_ADMIN_PAGE_LIMIT,
  ReviewApplicationInput,
  RejectApplicationInput,
  RequestRevisionInput,
  ListUsersQuery,
  UpdateUserStatusInput,
  UpdateUserRoleInput,
  ListAdminQuestionsQuery,
  CreateAdminQuestionInput,
  UpdateAdminQuestionInput,
  UpdateAdminPracticalTaskInput,
  UpdateAdminPracticalStepInput,
} from './admin.schema.js';

type TeacherApplicationStatusFilter =
  | 'PENDING'
  | 'NEEDS_REVISION'
  | 'RESUBMITTED'
  | 'APPROVED'
  | 'REJECTED';

const REVIEWABLE_APPLICATION_STATUSES = ['PENDING', 'RESUBMITTED'] as const;
const CLOSED_APPLICATION_STATUSES = ['APPROVED', 'REJECTED'] as const;

function isMissingBatch02TableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code;
  const msg = (err as { message?: string }).message || '';
  return code === 'P2021' || code === '42P01' || /does not exist/i.test(msg);
}

function normalizePagination(page: number, limit: number, defaultLimit: number) {
  const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
  const safeLimit =
    Number.isInteger(limit) && limit >= 1
      ? Math.min(limit, MAX_ADMIN_PAGE_LIMIT)
      : defaultLimit;
  return {
    page: safePage,
    limit: safeLimit,
    skip: (safePage - 1) * safeLimit,
  };
}

export class AdminService {
  /**
   * List teacher applications with pagination, status filter, and cross-page search.
   */
  async listTeacherApplications(
    status?: TeacherApplicationStatusFilter,
    page = 1,
    limit = 20,
    search?: string
  ) {
    const pagination = normalizePagination(page, limit, 20);
    const skip = pagination.skip;

    const where: any = {};
    if (status) {
      where.status = status;
    }
    if (search && search.trim() !== '') {
      const q = search.trim();
      where.OR = [
        { schoolName: { contains: q, mode: 'insensitive' } },
        { subject: { contains: q, mode: 'insensitive' } },
        { user: { displayName: { contains: q, mode: 'insensitive' } } },
        { user: { email: { contains: q, mode: 'insensitive' } } },
      ];
    }

    let applications: any[];
    let total: number;

    try {
      [applications, total] = await Promise.all([
        prisma.teacherApplication.findMany({
          where,
          skip,
          take: pagination.limit,
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                displayName: true,
                status: true,
                createdAt: true,
              },
            },
            reviewer: {
              select: {
                id: true,
                email: true,
                displayName: true,
              },
            },
            _count: {
              select: {
                documents: true,
                reviewLogs: true,
              },
            },
          },
        }),
        prisma.teacherApplication.count({ where }),
      ]);
    } catch (err) {
      if (!isMissingBatch02TableError(err)) {
        throw err;
      }
      [applications, total] = await Promise.all([
        prisma.teacherApplication.findMany({
          where,
          skip,
          take: pagination.limit,
          orderBy: { createdAt: 'desc' },
          include: {
            user: {
              select: {
                id: true,
                email: true,
                displayName: true,
                status: true,
                createdAt: true,
              },
            },
          },
        }),
        prisma.teacherApplication.count({ where }),
      ]);
    }

    return {
      applications,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  }

  /**
   * Retrieve complete case detail for a teacher application including safe document metadata & review timeline.
   */
  async getTeacherApplicationDetail(applicationId: string) {
    let application: any;
    try {
      application = await prisma.teacherApplication.findUnique({
        where: { id: applicationId },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
              createdAt: true,
              roles: {
                select: { role: { select: { name: true } } },
              },
            },
          },
          reviewer: {
            select: {
              id: true,
              email: true,
              displayName: true,
            },
          },
          documents: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              applicationId: true,
              originalFileName: true,
              mimeType: true,
              fileSizeBytes: true,
              sha256Hash: true,
              status: true,
              expiresAt: true,
              purgedAt: true,
              createdAt: true,
            },
          },
          reviewLogs: {
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              actorRole: true,
              action: true,
              previousStatus: true,
              nextStatus: true,
              note: true,
              createdAt: true,
              actor: {
                select: {
                  id: true,
                  displayName: true,
                  email: true,
                },
              },
            },
          },
        },
      });
    } catch (err) {
      if (!isMissingBatch02TableError(err)) {
        throw err;
      }
      application = await prisma.teacherApplication.findUnique({
        where: { id: applicationId },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              status: true,
              createdAt: true,
            },
          },
        },
      });
    }

    if (!application) {
      throw new NotFoundError('找不到指定的教師身分申請記錄');
    }

    return application;
  }

  /**
   * Approve teacher application (from PENDING or RESUBMITTED), grant TEACHER role,
   * schedule 30-day closed-case document retention, and write immutable review log.
   */
  async approveTeacherApplication(
    applicationId: string,
    adminId: string,
    input: ReviewApplicationInput,
    ipAddress?: string,
    userAgent?: string,
    actorRole: 'ADMIN' | 'PLATFORM_ADMIN' = 'ADMIN'
  ) {
    const application = await prisma.teacherApplication.findUnique({
      where: { id: applicationId },
      include: { user: true },
    });

    if (!application) {
      throw new NotFoundError('找不到指定的教師身分申請記錄');
    }

    if (application.userId === adminId) {
      throw new ForbiddenError(
        '安全防護：管理員不得審核自己的教師資格申請',
        'SELF_REVIEW_FORBIDDEN'
      );
    }

    if (!REVIEWABLE_APPLICATION_STATUSES.includes(application.status as any)) {
      throw new BadRequestError(`該申請目前狀態為 ${application.status}，無法重複審核`);
    }

    if (
      !application.user ||
      application.user.deletedAt != null ||
      application.user.status === 'SUSPENDED' ||
      application.user.status === 'DISABLED'
    ) {
      throw new BadRequestError('申請人帳號已停用、凍結或刪除，無法處理教師資格申請');
    }

    // Ensure TEACHER role exists
    let teacherRole = await prisma.role.findUnique({
      where: { name: 'TEACHER' },
    });

    if (!teacherRole) {
      teacherRole = await prisma.role.create({
        data: {
          name: 'TEACHER',
          description: '教師：可管理班級、建立作業、發布測驗與檢視學習分析',
        },
      });
    }

    const reviewNote = input.reviewNote || '審核通過，已開通教師權限';
    const reviewedAt = new Date();
    const docExpiresAt = new Date(
      reviewedAt.getTime() + CLOSED_CASE_RETENTION_DAYS * 24 * 60 * 60 * 1000
    );

    let updatedApp: any;

    if (typeof (prisma as any).teacherApplication?.updateMany === 'function') {
      updatedApp = await prisma.$transaction(async (tx) => {
        const transition = await tx.teacherApplication.updateMany({
          where: {
            id: applicationId,
            status: { in: [...REVIEWABLE_APPLICATION_STATUSES] },
          },
          data: {
            status: 'APPROVED',
            reviewedBy: adminId,
            reviewedAt,
            reviewNote,
            revisionDueAt: null,
          },
        });

        if (transition.count !== 1) {
          throw new ConflictError('該申請狀態已變更或已被其他管理員審核，無法重複核准');
        }

        await tx.userRole.upsert({
          where: {
            userId_roleId: {
              userId: application.userId,
              roleId: teacherRole!.id,
            },
          },
          create: {
            userId: application.userId,
            roleId: teacherRole!.id,
          },
          update: {},
        });

        if (typeof (tx as any).teacherProfile?.upsert === 'function') {
          await tx.teacherProfile
            .upsert({
              where: { userId: application.userId },
              create: {
                userId: application.userId,
                schoolName: application.schoolName,
                department: application.subject,
                title: null,
                isVerified: true,
              },
              update: {
                schoolName: application.schoolName,
                department: application.subject,
                isVerified: true,
              },
            })
            .catch((err) => {
              if (!isMissingBatch02TableError(err)) throw err;
            });
        }

        if (typeof (tx as any).teacherVerificationDocument?.updateMany === 'function') {
          await tx.teacherVerificationDocument
            .updateMany({
              where: { applicationId, status: 'ACTIVE' },
              data: { expiresAt: docExpiresAt },
            })
            .catch((err) => {
              if (!isMissingBatch02TableError(err)) throw err;
            });
        }

        await appendTeacherReviewLogSafely(tx, {
          applicationId,
          actorUserId: adminId,
          actorRole,
          action: 'APPROVED',
          previousStatus: application.status,
          nextStatus: 'APPROVED',
          note: reviewNote,
          ipAddress,
          userAgent,
        });

        await logAuditEvent({
          userId: adminId,
          action: 'TEACHER_APPLICATION_APPROVED',
          details: {
            applicationId,
            applicantUserId: application.userId,
            applicantEmail: application.user.email,
            fromStatus: application.status,
            note: reviewNote,
          },
          ipAddress,
          userAgent,
        });

        return tx.teacherApplication.findUnique({ where: { id: applicationId } });
      });
    } else {
      const [legacyUpdated] = await prisma.$transaction([
        prisma.teacherApplication.update({
          where: { id: applicationId },
          data: {
            status: 'APPROVED',
            reviewedBy: adminId,
            reviewedAt,
            reviewNote,
          },
        }),
        prisma.userRole.upsert({
          where: {
            userId_roleId: {
              userId: application.userId,
              roleId: teacherRole.id,
            },
          },
          create: {
            userId: application.userId,
            roleId: teacherRole.id,
          },
          update: {},
        }),
        logAuditEvent({
          userId: adminId,
          action: 'TEACHER_APPLICATION_APPROVED',
          details: {
            applicationId,
            applicantUserId: application.userId,
            applicantEmail: application.user.email,
            fromStatus: application.status,
            note: reviewNote,
          },
          ipAddress,
          userAgent,
        }),
      ]);
      updatedApp = legacyUpdated;
    }

    await persistentEmailService.notifySafely({
      userId: application.userId,
      recipientEmail: application.user.email,
      templateCode: 'TEACHER_REVIEW_RESULT',
      subject: '[碼上學 CODE TO KNOW] 恭喜！您的教師資格申請已通過審核',
      persistedPayload: {
        displayName: application.user.displayName,
        decision: 'APPROVED',
        decisionLabel: '審核通過',
        reviewNote: reviewNote.slice(0, 500),
      },
      referenceType: 'TEACHER_APPLICATION',
      referenceId: applicationId,
      dedupeKey: `tapp_rev:${applicationId}:APPROVED`,
    });

    return updatedApp;
  }

  /**
   * Request revision on a teacher application (PENDING / RESUBMITTED -> NEEDS_REVISION).
   */
  async requestTeacherApplicationRevision(
    applicationId: string,
    adminId: string,
    input: RequestRevisionInput,
    ipAddress?: string,
    userAgent?: string,
    actorRole: 'ADMIN' | 'PLATFORM_ADMIN' = 'ADMIN'
  ) {
    const application = await prisma.teacherApplication.findUnique({
      where: { id: applicationId },
      include: { user: true },
    });

    if (!application) {
      throw new NotFoundError('找不到指定的教師身分申請記錄');
    }

    if (application.userId === adminId) {
      throw new ForbiddenError(
        '安全防護：管理員不得審核自己的教師資格申請',
        'SELF_REVIEW_FORBIDDEN'
      );
    }

    if (!REVIEWABLE_APPLICATION_STATUSES.includes(application.status as any)) {
      throw new BadRequestError(
        `該申請目前狀態為 ${application.status}，僅「待審核」或「已補件待複審」案件可要求補件`
      );
    }

    if (
      !application.user ||
      application.user.deletedAt != null ||
      application.user.status === 'SUSPENDED' ||
      application.user.status === 'DISABLED'
    ) {
      throw new BadRequestError('申請人帳號已停用、凍結或刪除，無法處理教師資格申請');
    }

    const now = new Date();
    const dueDays = input.revisionDueDays ?? 14;
    const revisionDueAt = new Date(now.getTime() + dueDays * 24 * 60 * 60 * 1000);

    const updatedApp = await prisma.$transaction(async (tx) => {
      const transition = await tx.teacherApplication.updateMany({
        where: {
          id: applicationId,
          status: { in: [...REVIEWABLE_APPLICATION_STATUSES] },
        },
        data: {
          status: 'NEEDS_REVISION',
          reviewedBy: adminId,
          reviewedAt: now,
          reviewNote: input.reviewNote,
          revisionDueAt,
        },
      });

      if (transition.count !== 1) {
        throw new ConflictError('該申請狀態已變更或已被其他管理員審核');
      }

      await appendTeacherReviewLogSafely(tx, {
        applicationId,
        actorUserId: adminId,
        actorRole,
        action: 'REQUEST_REVISION',
        previousStatus: application.status,
        nextStatus: 'NEEDS_REVISION',
        note: input.reviewNote,
        ipAddress,
        userAgent,
        metadata: { revisionDueAt: revisionDueAt.toISOString() },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'TEACHER_APPLICATION_REVISION_REQUESTED',
        details: {
          applicationId,
          applicantUserId: application.userId,
          applicantEmail: application.user.email,
          fromStatus: application.status,
          revisionDueAt: revisionDueAt.toISOString(),
          note: input.reviewNote,
        },
        ipAddress,
        userAgent,
      });

      return tx.teacherApplication.findUnique({ where: { id: applicationId } });
    });

    await persistentEmailService.notifySafely({
      userId: application.userId,
      recipientEmail: application.user.email,
      templateCode: 'TEACHER_REVIEW_RESULT',
      subject: '[碼上學 CODE TO KNOW] 教師資格申請需要補充資料通知',
      persistedPayload: {
        displayName: application.user.displayName,
        decision: 'NEEDS_REVISION',
        decisionLabel: '需要補件',
        reviewNote: input.reviewNote.slice(0, 500),
        revisionDueAt: revisionDueAt.toISOString(),
      },
      referenceType: 'TEACHER_APPLICATION',
      referenceId: applicationId,
      dedupeKey: `tapp_rev:${applicationId}:NEEDS_REVISION:v${(application.revisionCount ?? 0) + 1}`,
    });

    return updatedApp;
  }

  /**
   * Reject teacher application (requires mandatory reviewNote >= 10 chars),
   * schedules 30-day closed-case document retention, and logs immutable history.
   */
  async rejectTeacherApplication(
    applicationId: string,
    adminId: string,
    input: RejectApplicationInput,
    ipAddress?: string,
    userAgent?: string,
    actorRole: 'ADMIN' | 'PLATFORM_ADMIN' = 'ADMIN'
  ) {
    const trimmedNote = (input.reviewNote || '').trim();
    if (trimmedNote.length < 10) {
      throw new BadRequestError('退回申請時必須填寫至少 10 字元的審核原因', 'REVIEW_NOTE_REQUIRED');
    }

    const application = await prisma.teacherApplication.findUnique({
      where: { id: applicationId },
      include: { user: true },
    });

    if (!application) {
      throw new NotFoundError('找不到指定的教師身分申請記錄');
    }

    if (application.userId === adminId) {
      throw new ForbiddenError(
        '安全防護：管理員不得審核自己的教師資格申請',
        'SELF_REVIEW_FORBIDDEN'
      );
    }

    if (!REVIEWABLE_APPLICATION_STATUSES.includes(application.status as any)) {
      throw new BadRequestError(`該申請目前狀態為 ${application.status}，無法重複審核`);
    }

    if (
      !application.user ||
      application.user.deletedAt != null ||
      application.user.status === 'SUSPENDED' ||
      application.user.status === 'DISABLED'
    ) {
      throw new BadRequestError('申請人帳號已停用、凍結或刪除，無法處理教師資格申請');
    }

    const reviewedAt = new Date();
    const docExpiresAt = new Date(
      reviewedAt.getTime() + CLOSED_CASE_RETENTION_DAYS * 24 * 60 * 60 * 1000
    );

    let updatedApp: any;

    if (typeof (prisma as any).teacherApplication?.updateMany === 'function') {
      updatedApp = await prisma.$transaction(async (tx) => {
        const transition = await tx.teacherApplication.updateMany({
          where: {
            id: applicationId,
            status: { in: [...REVIEWABLE_APPLICATION_STATUSES] },
          },
          data: {
            status: 'REJECTED',
            reviewedBy: adminId,
            reviewedAt,
            reviewNote: trimmedNote,
            revisionDueAt: null,
          },
        });

        if (transition.count !== 1) {
          throw new ConflictError('該申請狀態已變更或已被其他管理員審核，無法重複退回');
        }

        if (typeof (tx as any).teacherVerificationDocument?.updateMany === 'function') {
          await tx.teacherVerificationDocument
            .updateMany({
              where: { applicationId, status: 'ACTIVE' },
              data: { expiresAt: docExpiresAt },
            })
            .catch((err) => {
              if (!isMissingBatch02TableError(err)) throw err;
            });
        }

        await appendTeacherReviewLogSafely(tx, {
          applicationId,
          actorUserId: adminId,
          actorRole,
          action: 'REJECTED',
          previousStatus: application.status,
          nextStatus: 'REJECTED',
          note: trimmedNote,
          ipAddress,
          userAgent,
        });

        await logAuditEvent({
          userId: adminId,
          action: 'TEACHER_APPLICATION_REJECTED',
          details: {
            applicationId,
            applicantUserId: application.userId,
            applicantEmail: application.user.email,
            fromStatus: application.status,
            note: trimmedNote,
          },
          ipAddress,
          userAgent,
        });

        return tx.teacherApplication.findUnique({ where: { id: applicationId } });
      });
    } else {
      const [legacyUpdated] = await prisma.$transaction([
        prisma.teacherApplication.update({
          where: { id: applicationId },
          data: {
            status: 'REJECTED',
            reviewedBy: adminId,
            reviewedAt,
            reviewNote: trimmedNote,
          },
        }),
        logAuditEvent({
          userId: adminId,
          action: 'TEACHER_APPLICATION_REJECTED',
          details: {
            applicationId,
            applicantUserId: application.userId,
            applicantEmail: application.user.email,
            fromStatus: application.status,
            note: trimmedNote,
          },
          ipAddress,
          userAgent,
        }),
      ]);
      updatedApp = legacyUpdated;
    }

    await persistentEmailService.notifySafely({
      userId: application.userId,
      recipientEmail: application.user.email,
      templateCode: 'TEACHER_REVIEW_RESULT',
      subject: '[碼上學 CODE TO KNOW] 教師資格申請審核結果通知',
      persistedPayload: {
        displayName: application.user.displayName,
        decision: 'REJECTED',
        decisionLabel: '審核未通過',
        reviewNote: trimmedNote.slice(0, 500),
      },
      referenceType: 'TEACHER_APPLICATION',
      referenceId: applicationId,
      dedupeKey: `tapp_rev:${applicationId}:REJECTED`,
    });

    return updatedApp;
  }

  /**
   * Purge expired verification documents for CLOSED cases ONLY (APPROVED / REJECTED, >= 30 days).
   * Strictly NEVER deletes documents belonging to PENDING, NEEDS_REVISION, or RESUBMITTED cases.
   */
  async purgeExpiredTeacherDocuments(
    adminId: string,
    ipAddress?: string,
    userAgent?: string,
    actorRole: 'ADMIN' | 'PLATFORM_ADMIN' = 'ADMIN'
  ) {
    const now = new Date();
    const candidates = await prisma.teacherVerificationDocument.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lte: now },
        application: {
          status: { in: [...CLOSED_APPLICATION_STATUSES] },
        },
      },
      include: {
        application: {
          select: { id: true, status: true },
        },
      },
    });

    const storage = getTeacherDocumentStorage();
    const purgedDocumentIds: string[] = [];

    for (const doc of candidates) {
      // Double-guard in code: never delete active-review documents
      if (!CLOSED_APPLICATION_STATUSES.includes(doc.application.status as any)) {
        continue;
      }

      await storage.deleteObject({
        bucket: doc.storageBucket,
        storageKey: doc.storageKey,
      });

      await prisma.teacherVerificationDocument.update({
        where: { id: doc.id },
        data: {
          status: 'PURGED',
          purgedAt: new Date(),
        },
      });

      await appendTeacherReviewLogSafely(prisma, {
        applicationId: doc.applicationId,
        actorUserId: adminId,
        actorRole,
        action: 'DOCUMENT_PURGED',
        previousStatus: doc.application.status,
        nextStatus: doc.application.status,
        note: `依 30 日結案留存政策自動清理證明文件：${doc.originalFileName}（SHA-256 留存）`,
        ipAddress,
        userAgent,
        metadata: { documentId: doc.id, sha256Hash: doc.sha256Hash },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'TEACHER_DOCUMENT_PURGED',
        details: {
          applicationId: doc.applicationId,
          documentId: doc.id,
          sha256Hash: doc.sha256Hash,
          applicationStatus: doc.application.status,
        },
        ipAddress,
        userAgent,
      });

      purgedDocumentIds.push(doc.id);
    }

    return {
      checkedCount: candidates.length,
      purgedCount: purgedDocumentIds.length,
      purgedDocumentIds,
    };
  }

  /**
   * List platform audit logs.
   */
  async listAuditLogs(page = 1, limit = 50) {
    const pagination = normalizePagination(page, limit, 50);

    const [rawLogs, total] = await Promise.all([
      prisma.auditLog.findMany({
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          userId: true,
          action: true,
          details: true,
          ipAddress: true,
          userAgent: true,
          createdAt: true,
          user: {
            select: { id: true, email: true, displayName: true },
          },
        },
      }),
      prisma.auditLog.count(),
    ]);

    const logs = rawLogs.map((entry) => ({
      ...entry,
      details: sanitizeAuditDetails(entry.details),
    }));

    return {
      logs,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  }

  /**
   * Retrieves real database platform metrics (users, roles, questions, attempts, practicals, apps).
   * All metrics are computed dynamically from actual DB records (strictly NO hardcoded numbers).
   */
  async getPlatformOverview() {
    const [
      totalUsers,
      activeUsers,
      studentCount,
      teacherCount,
      adminCount,
      totalClassrooms,
      activeClassrooms,
      totalQuestions,
      totalExamsTaken,
      totalPracticalPractices,
      pendingTeacherApplications,
      totalAuditLogs,
    ] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.user.count({ where: { status: 'ACTIVE', deletedAt: null } }),
      prisma.userRole.count({ where: { role: { name: 'STUDENT' } } }),
      prisma.userRole.count({ where: { role: { name: 'TEACHER' } } }),
      prisma.userRole.count({ where: { role: { name: { in: ['ADMIN', 'PLATFORM_ADMIN'] } } } }),
      prisma.class.count(),
      prisma.class.count({ where: { status: 'ACTIVE' } }),
      prisma.question.count(),
      prisma.examAttempt.count({ where: { submittedAt: { not: null } } }),
      prisma.practicalProgress.count(),
      prisma.teacherApplication.count({ where: { status: { in: ['PENDING', 'RESUBMITTED'] } } }),
      prisma.auditLog.count(),
    ]);

    return {
      users: {
        total: totalUsers,
        active: activeUsers,
        students: studentCount,
        teachers: teacherCount,
        admins: adminCount,
      },
      classrooms: {
        total: totalClassrooms,
        active: activeClassrooms,
      },
      content: {
        officialQuestionsCount: totalQuestions,
        examAttemptsTaken: totalExamsTaken,
        practicalPracticesCount: totalPracticalPractices,
      },
      governance: {
        pendingTeacherApplications,
        totalAuditLogs,
      },
    };
  }

  /**
   * Lists users with search (email/displayName), role filter, status filter, and pagination.
   */
  async listUsers(query: ListUsersQuery) {
    const pagination = normalizePagination(query.page || 1, query.limit || 20, 20);
    const skip = pagination.skip;

    const where: any = {
      deletedAt: null,
    };

    if (query.search && query.search.trim() !== '') {
      const q = query.search.trim();
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { displayName: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (query.role) {
      where.roles = {
        some: {
          role: { name: query.role },
        },
      };
    }

    if (query.status) {
      where.status = query.status;
    }

    const baseSelect = {
      id: true,
      email: true,
      displayName: true,
      avatarUrl: true,
      status: true,
      emailVerifiedAt: true,
      passwordHash: true,
      createdAt: true,
      roles: {
        select: {
          role: { select: { name: true } },
        },
      },
      sessions: {
        orderBy: { createdAt: 'desc' as const },
        take: 1,
        select: { createdAt: true },
      },
      _count: {
        select: {
          examAttempts: true,
          practicalProgresses: true,
          classEnrollments: true,
        },
      },
    };

    let users: any[];
    let total: number;
    try {
      [users, total] = await Promise.all([
        prisma.user.findMany({
          where,
          skip,
          take: pagination.limit,
          orderBy: { createdAt: 'desc' },
          select: {
            ...baseSelect,
            identities: {
              select: {
                id: true,
                provider: true,
                providerEmail: true,
                providerEmailVerified: true,
                linkedAt: true,
                lastLoginAt: true,
              },
            },
          },
        }),
        prisma.user.count({ where }),
      ]);
    } catch (err: any) {
      const code = err?.code || err?.meta?.code;
      if (code !== 'P2021' && code !== 'P2022' && !String(err?.message || '').includes('user_identities')) {
        throw err;
      }
      [users, total] = await Promise.all([
        prisma.user.findMany({
          where,
          skip,
          take: pagination.limit,
          orderBy: { createdAt: 'desc' },
          select: baseSelect,
        }),
        prisma.user.count({ where }),
      ]);
    }

    return {
      users: users.map((u: any) => {
        const identities = Array.isArray(u.identities) ? u.identities : [];
        const googleIdentity = identities.find((item: any) => item.provider === 'GOOGLE');
        const hasLocalPassword = u.passwordHash === undefined ? true : Boolean(u.passwordHash);
        const authProviders: Array<'EMAIL' | 'GOOGLE'> = [];
        if (hasLocalPassword) authProviders.push('EMAIL');
        if (googleIdentity) authProviders.push('GOOGLE');
        if (authProviders.length === 0) authProviders.push('EMAIL');

        const latestSessionLogin = u.sessions?.[0]?.createdAt
          ? new Date(u.sessions[0].createdAt).toISOString()
          : null;
        const latestGoogleLogin = googleIdentity?.lastLoginAt
          ? new Date(googleIdentity.lastLoginAt).toISOString()
          : null;
        const lastLoginAt =
          latestSessionLogin && latestGoogleLogin
            ? latestSessionLogin >= latestGoogleLogin
              ? latestSessionLogin
              : latestGoogleLogin
            : latestSessionLogin || latestGoogleLogin;

        return {
          id: u.id,
          email: u.email,
          displayName: u.displayName,
          avatarUrl: u.avatarUrl,
          status: u.status,
          emailVerified: Boolean(u.emailVerifiedAt),
          emailVerifiedAt: u.emailVerifiedAt ? new Date(u.emailVerifiedAt).toISOString() : null,
          hasLocalPassword,
          authProviders,
          googleLinked: Boolean(googleIdentity),
          googleEmailVerified: Boolean(googleIdentity?.providerEmailVerified),
          googleLinkedAt: googleIdentity?.linkedAt
            ? new Date(googleIdentity.linkedAt).toISOString()
            : null,
          createdAt: u.createdAt.toISOString(),
          lastLoginAt,
          roles: u.roles.map((r: any) => r.role.name),
          activityCounts: {
            exams: u._count?.examAttempts ?? 0,
            practicals: u._count?.practicalProgresses ?? 0,
            enrolledClasses: u._count?.classEnrollments ?? 0,
          },
        };
      }),
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit),
      },
    };
  }

  /**
   * Updates user status (ACTIVE, SUSPENDED, DISABLED).
   * Prevents admin from locking themselves out.
   */
  async updateUserStatus(
    adminId: string,
    targetUserId: string,
    input: UpdateUserStatusInput,
    ipAddress?: string,
    userAgent?: string,
    actorRole: 'ADMIN' | 'PLATFORM_ADMIN' = 'ADMIN'
  ) {
    if (adminId === targetUserId) {
      throw new BadRequestError('安全防護：管理員無法修改自己的帳號狀態');
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      include: {
        roles: {
          select: { role: { select: { name: true } } },
        },
      },
    });

    if (!targetUser || targetUser.deletedAt != null) {
      throw new NotFoundError('找不到指定的使用者帳號');
    }

    const targetRoleNames = ((targetUser as any).roles || []).map((r: any) => r.role.name as string);
    const targetIsPrivileged = targetRoleNames.some((r: string) =>
      ['PLATFORM_ADMIN', 'ADMIN', 'SYSTEM_OPERATOR'].includes(r)
    );

    if (actorRole !== 'PLATFORM_ADMIN' && targetIsPrivileged) {
      await recordSecurityEventSafely({
        eventType: 'RBAC_PRIVILEGE_ESCALATION_BLOCKED',
        severity: 'HIGH',
        userId: adminId,
        ipAddress,
        userAgent,
        details: {
          action: 'UPDATE_USER_STATUS',
          targetUserId,
          targetRoles: targetRoleNames,
          actorRole,
        },
      });
      throw new ForbiddenError(
        '權限不足：一般管理員不得停用或修改平台總管理員、其他管理員或系統維運帳號之狀態',
        'INSUFFICIENT_PERMISSIONS'
      );
    }

    const targetHasAdminTier = targetRoleNames.some((r: string) =>
      ['PLATFORM_ADMIN', 'ADMIN'].includes(r)
    );
    if (targetHasAdminTier && input.status !== 'ACTIVE' && typeof (prisma as any).user?.count === 'function') {
      const otherActiveAdmins = await prisma.user.count({
        where: {
          id: { not: targetUserId },
          deletedAt: null,
          status: 'ACTIVE',
          roles: {
            some: {
              role: { name: { in: ['ADMIN', 'PLATFORM_ADMIN'] } },
            },
          },
        },
      });
      if (otherActiveAdmins === 0) {
        throw new BadRequestError(
          '安全防護：無法停用最後一位啟用中的平台管理員帳號',
          'LAST_ADMIN_PROTECTED'
        );
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: targetUserId },
        data: { status: input.status },
        select: { id: true, email: true, displayName: true, status: true },
      });

      if (input.status !== 'ACTIVE' && typeof (tx as any).session?.updateMany === 'function') {
        await (tx as any).session
          .updateMany({
            where: { userId: targetUserId, revokedAt: null },
            data: { revokedAt: new Date() },
          })
          .catch(() => {});
      }

      await logAuditEvent({
        userId: adminId,
        action: 'USER_STATUS_UPDATED',
        details: {
          targetUserId,
          targetUserEmail: u.email,
          previousStatus: targetUser.status,
          newStatus: input.status,
          actorRole,
        },
        ipAddress,
        userAgent,
      });

      if (input.status !== 'ACTIVE' || targetIsPrivileged) {
        await recordSecurityEventSafely({
          eventType: 'SENSITIVE_ADMIN_ACTION',
          severity: 'WARNING',
          userId: adminId,
          ipAddress,
          userAgent,
          details: {
            action: 'USER_STATUS_UPDATED',
            targetUserId,
            newStatus: input.status,
          },
        });
      }

      return u;
    });

    return updated;
  }

  /**
   * Grants or revokes user roles (STUDENT, TEACHER, ADMIN, PLATFORM_ADMIN).
   * Prevents self-lockout, protects the last active admin (LAST_ADMIN_PROTECTED),
   * logs revocation reason, and notifies user when TEACHER role is revoked.
   */
  async updateUserRole(
    adminId: string,
    targetUserId: string,
    input: UpdateUserRoleInput,
    ipAddress?: string,
    userAgent?: string,
    actorRole?: 'ADMIN' | 'PLATFORM_ADMIN'
  ) {
    if (actorRole === 'ADMIN') {
      await recordSecurityEventSafely({
        eventType: 'RBAC_PRIVILEGE_ESCALATION_BLOCKED',
        severity: 'HIGH',
        userId: adminId,
        ipAddress,
        userAgent,
        details: {
          action: 'UPDATE_USER_ROLE',
          targetUserId,
          role: input.role,
          roleAction: input.action,
          actorRole,
        },
      });
      throw new ForbiddenError(
        '權限不足：僅平台總管理員 (PLATFORM_ADMIN) 可變更使用者角色',
        'INSUFFICIENT_PERMISSIONS'
      );
    }

    if (adminId === targetUserId && input.action === 'grant') {
      throw new BadRequestError(
        '安全防護：管理員禁止對自己進行權限提升或授與新角色',
        'SELF_PRIVILEGE_ESCALATION_FORBIDDEN'
      );
    }

    const isAdminTierRole = input.role === 'ADMIN' || input.role === 'PLATFORM_ADMIN';

    if (adminId === targetUserId && isAdminTierRole && input.action === 'revoke') {
      throw new BadRequestError('安全防護：管理員無法撤銷自己的管理員權限');
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      include: { roles: { select: { role: { select: { name: true } } } } },
    });

    if (!targetUser) {
      throw new NotFoundError('找不到指定的使用者帳號');
    }

    // Strict Separation of Duties: SYSTEM_OPERATOR cannot co-exist with ADMIN / PLATFORM_ADMIN
    const currentRoleNames = ((targetUser as any).roles || []).map((r: any) => r.role.name);
    if (input.action === 'grant') {
      const hasAdmin =
        currentRoleNames.includes('ADMIN') || currentRoleNames.includes('PLATFORM_ADMIN');
      if (input.role === 'SYSTEM_OPERATOR' && hasAdmin) {
        throw new BadRequestError(
          '職責分離限制 (SoD)：已具備管理員身分的帳號不得同時授予 SYSTEM_OPERATOR',
          'SOD_ROLE_CONFLICT'
        );
      }
      if (isAdminTierRole && currentRoleNames.includes('SYSTEM_OPERATOR')) {
        throw new BadRequestError(
          '職責分離限制 (SoD)：系統維運員帳號不得同時授予 ADMIN 或 PLATFORM_ADMIN',
          'SOD_ROLE_CONFLICT'
        );
      }
    }

    // Last Active Admin protection (ADMIN / PLATFORM_ADMIN)
    if (isAdminTierRole && input.action === 'revoke') {
      const otherActiveAdmins =
        typeof (prisma as any).user?.count === 'function'
          ? await prisma.user.count({
              where: {
                id: { not: targetUserId },
                deletedAt: null,
                status: 'ACTIVE',
                roles: {
                  some: {
                    role: { name: { in: ['ADMIN', 'PLATFORM_ADMIN'] } },
                  },
                },
              },
            })
          : 1;

      const alternateAdminRole = input.role === 'ADMIN' ? 'PLATFORM_ADMIN' : 'ADMIN';
      const targetKeepsAlternateAdmin =
        typeof (prisma as any).userRole?.count === 'function'
          ? await prisma.userRole.count({
              where: {
                userId: targetUserId,
                role: { name: alternateAdminRole },
              },
            })
          : 0;

      if (otherActiveAdmins === 0 && targetKeepsAlternateAdmin === 0) {
        throw new BadRequestError(
          '安全防護：系統必須至少保留一位啟用中的平台管理員（ADMIN 或 PLATFORM_ADMIN）',
          'LAST_ADMIN_PROTECTED'
        );
      }
    }

    const roleDescriptions: Record<string, string> = {
      PLATFORM_ADMIN: '平台總管理員',
      ADMIN: '平台管理員',
      SYSTEM_OPERATOR: '系統維運操作員',
      TEACHER: '教師',
      STUDENT: '一般學員',
    };

    let role = await prisma.role.findUnique({
      where: { name: input.role },
    });

    if (!role) {
      role = await prisma.role.create({
        data: {
          name: input.role,
          description: roleDescriptions[input.role] || input.role,
        },
      });
    }

    await prisma.$transaction(async (tx) => {
      if (input.action === 'grant') {
        await tx.userRole.upsert({
          where: {
            userId_roleId: {
              userId: targetUserId,
              roleId: role!.id,
            },
          },
          create: {
            userId: targetUserId,
            roleId: role!.id,
          },
          update: {},
        });
      } else {
        await tx.userRole.deleteMany({
          where: {
            userId: targetUserId,
            roleId: role!.id,
          },
        });
      }

      if (input.role === 'TEACHER' && input.action === 'revoke') {
        const latestApp =
          typeof (tx as any).teacherApplication?.findFirst === 'function'
            ? await tx.teacherApplication
                .findFirst({
                  where: { userId: targetUserId },
                  orderBy: { createdAt: 'desc' },
                  select: { id: true, status: true },
                })
                .catch(() => null)
            : null;
        if (latestApp) {
          await appendTeacherReviewLogSafely(tx, {
            applicationId: latestApp.id,
            actorUserId: adminId,
            actorRole,
            action: 'ROLE_REVOKED',
            previousStatus: latestApp.status,
            nextStatus: latestApp.status,
            note: input.reason || '平台管理員撤銷教師資格權限',
            ipAddress,
            userAgent,
          });
        }
      }

      await logAuditEvent({
        userId: adminId,
        action: input.action === 'grant' ? 'USER_ROLE_GRANTED' : 'USER_ROLE_REVOKED',
        details: {
          targetUserId,
          targetUserEmail: targetUser.email,
          role: input.role,
          ...(input.reason ? { reason: input.reason } : {}),
        },
        ipAddress,
        userAgent,
      });
    });

    if (input.role === 'TEACHER' && input.action === 'revoke') {
      await persistentEmailService.notifySafely({
        userId: targetUserId,
        recipientEmail: targetUser.email,
        templateCode: 'TEACHER_REVIEW_RESULT',
        subject: '[碼上學 CODE TO KNOW] 您的教師身分權限異動通知',
        persistedPayload: {
          displayName: targetUser.displayName,
          decision: 'ROLE_REVOKED',
          decisionLabel: '教師權限已撤銷',
          reviewNote: (
            input.reason || '您的教師身分權限已由平台管理員撤銷，如有疑問請聯繫系統管理員。'
          ).slice(0, 500),
        },
        referenceType: 'USER_ROLE',
        referenceId: targetUserId,
        dedupeKey: `trole_rev:${targetUserId}:${Date.now()}`,
      });
    }

    const refreshedUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        roles: {
          select: { role: { select: { name: true } } },
        },
      },
    });

    return {
      id: refreshedUser?.id,
      email: refreshedUser?.email,
      displayName: refreshedUser?.displayName,
      status: refreshedUser?.status,
      roles: refreshedUser?.roles.map((r) => r.role.name) || [],
    };
  }

  /**
   * List theory questions for Admin Question Bank management (supports ACTIVE / DEPRECATED / ALL).
   */
  async listQuestions(query: ListAdminQuestionsQuery) {
    const pagination = normalizePagination(
      Number(query.page) || 1,
      Number(query.limit) || 20,
      20
    );

    const where: any = {};
    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query.questionType) {
      where.questionType = query.questionType;
    }
    if (query.subjectCode && query.subjectCode.trim()) {
      where.subject = {
        code: query.subjectCode.trim(),
      };
    }
    if (query.search && query.search.trim()) {
      const keyword = query.search.trim();
      where.OR = [
        { questionText: { contains: keyword, mode: 'insensitive' } },
        { explanation: { contains: keyword, mode: 'insensitive' } },
        { sourceName: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [questions, total, subjects] = await Promise.all([
      prisma.question.findMany({
        where,
        skip: pagination.skip,
        take: pagination.limit,
        orderBy: [{ subject: { displayOrder: 'asc' } }, { officialNumber: 'asc' }, { createdAt: 'desc' }],
        include: {
          subject: {
            select: {
              id: true,
              code: true,
              title: true,
              certification: {
                select: { code: true, name: true },
              },
            },
          },
          options: {
            orderBy: { displayOrder: 'asc' },
            select: {
              id: true,
              key: true,
              text: true,
              displayOrder: true,
            },
          },
        },
      }),
      prisma.question.count({ where }),
      prisma.subject.findMany({
        where: { examType: 'THEORY' },
        orderBy: { displayOrder: 'asc' },
        select: {
          id: true,
          code: true,
          title: true,
          _count: { select: { questions: true } },
        },
      }),
    ]);

    return {
      questions,
      subjects: subjects.map((s) => ({
        id: s.id,
        code: s.code,
        title: s.title,
        questionCount: s._count.questions,
      })),
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total,
        totalPages: Math.ceil(total / pagination.limit) || 1,
      },
    };
  }

  private validateQuestionOptionsAndAnswer(
    options: Array<{ key: string; text: string }>,
    correctAnswer: string,
    questionType: string
  ) {
    const keys = options.map((o) => o.key);
    const uniqueKeys = new Set(keys);
    if (uniqueKeys.size !== keys.length) {
      throw new BadRequestError('選項代號 (A/B/C/D) 不得重複');
    }

    const answerKeys = correctAnswer.split(',').filter(Boolean);
    const uniqueAnswers = new Set(answerKeys);
    if (uniqueAnswers.size !== answerKeys.length) {
      throw new BadRequestError('正確答案包含重複選項代號');
    }
    if (questionType !== 'MULTIPLE_CHOICE' && answerKeys.length > 1) {
      throw new BadRequestError('單選題或是非題僅能指定單一正確答案');
    }
    for (const ansKey of answerKeys) {
      if (!uniqueKeys.has(ansKey)) {
        throw new BadRequestError(`正確答案 ${ansKey} 不存在於所提供的選項中`);
      }
    }
  }

  /**
   * Create a new question + options atomically (ADMIN only) and log AuditLog.
   */
  async createQuestion(
    adminId: string,
    input: CreateAdminQuestionInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    this.validateQuestionOptionsAndAnswer(input.options, input.correctAnswer, input.questionType);

    const subject = await prisma.subject.findFirst({
      where: { code: input.subjectCode },
    });

    if (!subject) {
      throw new NotFoundError(`找不到指定的科目代碼：${input.subjectCode}`);
    }

    const created = await prisma.$transaction(async (tx) => {
      const question = await tx.question.create({
        data: {
          subjectId: subject.id,
          officialNumber: input.officialNumber ?? null,
          questionText: input.questionText,
          codeSnippet: input.codeSnippet ?? null,
          questionType: input.questionType,
          difficulty: input.difficulty,
          correctAnswer: input.correctAnswer,
          explanation: input.explanation,
          sourceName: input.sourceName,
          sourceVersion: input.sourceVersion,
          sourceOrigin: 'PLATFORM_SUPPLEMENT',
          imageUrl: (input as any).imageUrl ?? null,
          reviewStatus: 'APPROVED',
          version: 1,
          status: 'ACTIVE',
          options: {
            create: input.options.map((opt, idx) => ({
              key: opt.key,
              text: opt.text,
              displayOrder: idx + 1,
            })),
          },
        },
        include: {
          subject: {
            select: {
              id: true,
              code: true,
              title: true,
            },
          },
          options: {
            orderBy: { displayOrder: 'asc' },
          },
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_QUESTION_CREATED',
        details: {
          questionId: question.id,
          subjectCode: subject.code,
          questionType: question.questionType,
          sourceVersion: question.sourceVersion,
        },
        ipAddress,
        userAgent,
      });

      return question;
    });

    return created;
  }

  /**
   * Update question content, options, or ACTIVE/DEPRECATED status (ADMIN only).
   */
  async updateQuestion(
    adminId: string,
    questionId: string,
    input: UpdateAdminQuestionInput & {
      imageUrl?: string | null;
      reviewStatus?: 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED';
      revisionNote?: string;
      confirmOfficialOverride?: boolean;
    },
    ipAddress?: string,
    userAgent?: string,
    actorRole: 'ADMIN' | 'PLATFORM_ADMIN' = 'ADMIN'
  ) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestError('請至少提供一個需要更新的題目欄位');
    }

    const existing = await prisma.question.findUnique({
      where: { id: questionId },
      include: { options: { orderBy: { displayOrder: 'asc' } } },
    });

    if (!existing) {
      throw new NotFoundError('找不到指定的題目紀錄');
    }

    const officialProtected = isOfficialProtectedQuestion(existing as any);
    const changesOfficialCore =
      (input.questionText !== undefined && input.questionText !== existing.questionText) ||
      (input.correctAnswer !== undefined && input.correctAnswer !== existing.correctAnswer) ||
      input.options !== undefined;

    if (officialProtected && changesOfficialCore) {
      if (actorRole !== 'PLATFORM_ADMIN' || !input.confirmOfficialOverride) {
        throw new ForbiddenError(
          '官方來源題庫保護：17300 正式官方試題之題幹、選項與官方答案受保護；僅平台總管理員 (PLATFORM_ADMIN) 確認官方堪誤覆寫後可調整核心題幹，一般管理員可補充或修訂教學解析與難度標記',
          'OFFICIAL_SOURCE_PROTECTED'
        );
      }
    }

    const effectiveOptions = input.options ?? existing.options.map((o) => ({ key: o.key, text: o.text }));
    const effectiveAnswer = input.correctAnswer ?? existing.correctAnswer;
    const effectiveType = input.questionType ?? existing.questionType;

    this.validateQuestionOptionsAndAnswer(effectiveOptions, effectiveAnswer, effectiveType);

    const nextVersion = ((existing as any).version || 1) + 1;

    const updated = await prisma.$transaction(async (tx) => {
      if (typeof (tx as any).questionRevision?.create === 'function') {
        await (tx as any).questionRevision
          .create({
            data: {
              questionId,
              version: (existing as any).version || 1,
              note: input.revisionNote || '管理後台更新題目紀錄',
              editedById: adminId,
              snapshotJson: {
                questionText: existing.questionText,
                codeSnippet: existing.codeSnippet,
                imageUrl: (existing as any).imageUrl ?? null,
                correctAnswer: existing.correctAnswer,
                explanation: existing.explanation,
                difficulty: existing.difficulty,
                status: existing.status,
                options: existing.options.map((o) => ({ key: o.key, text: o.text })),
              },
            },
          })
          .catch(() => {});
      }

      if (input.options) {
        await tx.questionOption.deleteMany({
          where: { questionId },
        });
        await tx.questionOption.createMany({
          data: input.options.map((opt, idx) => ({
            questionId,
            key: opt.key,
            text: opt.text,
            displayOrder: idx + 1,
          })),
        });
      }

      const question = await tx.question.update({
        where: { id: questionId },
        data: {
          ...(input.questionText !== undefined ? { questionText: input.questionText } : {}),
          ...(input.codeSnippet !== undefined ? { codeSnippet: input.codeSnippet } : {}),
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
          ...(input.questionType !== undefined ? { questionType: input.questionType } : {}),
          ...(input.difficulty !== undefined ? { difficulty: input.difficulty } : {}),
          ...(input.correctAnswer !== undefined ? { correctAnswer: input.correctAnswer } : {}),
          ...(input.explanation !== undefined ? { explanation: input.explanation } : {}),
          ...(input.sourceName !== undefined ? { sourceName: input.sourceName } : {}),
          ...(input.sourceVersion !== undefined ? { sourceVersion: input.sourceVersion } : {}),
          ...(input.reviewStatus !== undefined ? { reviewStatus: input.reviewStatus } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          version: nextVersion,
        },
        include: {
          subject: {
            select: {
              id: true,
              code: true,
              title: true,
            },
          },
          options: {
            orderBy: { displayOrder: 'asc' },
          },
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_QUESTION_UPDATED',
        details: {
          questionId: question.id,
          updatedFields: Object.keys(input),
          status: question.status,
        },
        ipAddress,
        userAgent,
      });

      return question;
    });

    return updated;
  }

  /**
   * Soft-archive (DEPRECATE) a question so historical exam snapshots & wrong-question records remain intact.
   */
  async archiveQuestion(
    adminId: string,
    questionId: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const existing = await prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!existing) {
      throw new NotFoundError('找不到指定的題目紀錄');
    }

    const archived = await prisma.$transaction(async (tx) => {
      const question = await tx.question.update({
        where: { id: questionId },
        data: { status: 'DEPRECATED' },
        select: {
          id: true,
          status: true,
          questionText: true,
          updatedAt: true,
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_QUESTION_ARCHIVED',
        details: {
          questionId: question.id,
          previousStatus: existing.status,
          newStatus: 'DEPRECATED',
        },
        ipAddress,
        userAgent,
      });

      return question;
    });

    return archived;
  }

  /**
   * List all official practical tasks and their ordered steps for Admin management.
   */
  async listPracticals() {
    const tasks = await prisma.practicalTask.findMany({
      orderBy: { taskNumber: 'asc' },
      include: {
        steps: {
          orderBy: [{ version: 'asc' }, { stepNumber: 'asc' }],
          select: {
            id: true,
            version: true,
            stepNumber: true,
            title: true,
            description: true,
            pitfallWarning: true,
            updatedAt: true,
          },
        },
        _count: {
          select: {
            progresses: true,
            steps: true,
          },
        },
      },
    });

    return {
      tasks: tasks.map((t) => ({
        id: t.id,
        taskCode: t.taskCode,
        taskNumber: t.taskNumber,
        title: t.title,
        theme: t.theme,
        canvasWidth: t.canvasWidth,
        estimatedMinutes: t.estimatedMinutes,
        materialPath: t.materialPath,
        status: t.status,
        stepCount: t._count.steps,
        practiceCount: t._count.progresses,
        updatedAt: t.updatedAt,
        steps: t.steps,
      })),
    };
  }

  /**
   * Update practical task metadata / status (AVAILABLE | MAINTENANCE) and log AuditLog.
   */
  async updatePracticalTask(
    adminId: string,
    taskId: string,
    input: UpdateAdminPracticalTaskInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestError('請至少提供一個要更新的術科題組欄位');
    }

    const existing = await prisma.practicalTask.findUnique({ where: { id: taskId } });
    if (!existing) {
      throw new NotFoundError('找不到指定的術科題組');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const task = await tx.practicalTask.update({
        where: { id: taskId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.theme !== undefined ? { theme: input.theme } : {}),
          ...(input.estimatedMinutes !== undefined ? { estimatedMinutes: input.estimatedMinutes } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.defaultHtmlCode !== undefined ? { defaultHtmlCode: input.defaultHtmlCode } : {}),
          ...(input.defaultCssCode !== undefined ? { defaultCssCode: input.defaultCssCode } : {}),
          ...(input.defaultJsCode !== undefined ? { defaultJsCode: input.defaultJsCode } : {}),
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_PRACTICAL_TASK_UPDATED',
        details: {
          taskId: task.id,
          taskCode: task.taskCode,
          updatedFields: Object.keys(input),
          status: task.status,
        },
        ipAddress,
        userAgent,
      });

      return task;
    });

    return updated;
  }

  /**
   * Update practical step title / description / pitfallWarning and log AuditLog.
   */
  async updatePracticalStep(
    adminId: string,
    stepId: string,
    input: UpdateAdminPracticalStepInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestError('請至少提供一個要更新的術科步驟欄位');
    }

    const existing = await prisma.practicalStep.findUnique({ where: { id: stepId } });
    if (!existing) {
      throw new NotFoundError('找不到指定的術科操作步驟');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const step = await tx.practicalStep.update({
        where: { id: stepId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.pitfallWarning !== undefined ? { pitfallWarning: input.pitfallWarning } : {}),
        },
      });

      await logAuditEvent({
        userId: adminId,
        action: 'ADMIN_PRACTICAL_STEP_UPDATED',
        details: {
          stepId: step.id,
          taskId: step.taskId,
          version: step.version,
          stepNumber: step.stepNumber,
          updatedFields: Object.keys(input),
        },
        ipAddress,
        userAgent,
      });

      return step;
    });

    return updated;
  }
}

export const adminService = new AdminService();
