import crypto from 'node:crypto';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { logAuditEvent } from '../../utils/audit.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors.js';
import { persistentEmailService } from '../../services/persistent-email.service.js';
import {
  getTeacherDocumentStorage,
  MAX_SIGNED_URL_TTL_SECONDS,
  MAX_TEACHER_DOCS_PER_APP,
  validateTeacherDocumentBuffer,
} from '../../services/teacher-document-storage.service.js';
import {
  ApplyTeacherInput,
  ResubmitTeacherApplicationInput,
  UpdateTeacherProfileInput,
} from './teacher.schema.js';

const ACTIVE_APPLICATION_STATUSES = ['PENDING', 'NEEDS_REVISION', 'RESUBMITTED'] as const;

function isMissingBatch02TableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code;
  const msg = (err as { message?: string }).message || '';
  return code === 'P2021' || code === '42P01' || /does not exist/i.test(msg);
}

export async function appendTeacherReviewLogSafely(
  client: any,
  entry: {
    applicationId: string;
    actorUserId?: string | null;
    actorRole?: string;
    action: string;
    previousStatus?: string | null;
    nextStatus?: string | null;
    note?: string | null;
    ipAddress?: string;
    userAgent?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  if (typeof client?.teacherApplicationReviewLog?.create !== 'function') {
    return;
  }
  try {
    const metadataJson =
      entry.ipAddress || entry.userAgent || entry.metadata
        ? {
            ...(entry.metadata || {}),
            ...(entry.ipAddress ? { ipAddress: entry.ipAddress } : {}),
            ...(entry.userAgent ? { userAgent: entry.userAgent.slice(0, 250) } : {}),
          }
        : undefined;

    await client.teacherApplicationReviewLog.create({
      data: {
        applicationId: entry.applicationId,
        actorUserId: entry.actorUserId ?? null,
        actorRole: entry.actorRole || 'STUDENT',
        action: entry.action,
        previousStatus: entry.previousStatus ?? null,
        nextStatus: entry.nextStatus ?? null,
        note: entry.note ? entry.note.slice(0, 1000) : null,
        ...(metadataJson ? { metadataJson } : {}),
      },
    });
  } catch (err) {
    if (isMissingBatch02TableError(err)) {
      return;
    }
    throw err;
  }
}

function serializeSafeDocument(doc: {
  id: string;
  applicationId: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  sha256Hash: string;
  status: string;
  expiresAt: Date | null;
  purgedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: doc.id,
    applicationId: doc.applicationId,
    originalFileName: doc.originalFileName,
    mimeType: doc.mimeType,
    fileSizeBytes: doc.fileSizeBytes,
    sha256Hash: doc.sha256Hash,
    status: doc.status,
    expiresAt: doc.expiresAt,
    purgedAt: doc.purgedAt,
    createdAt: doc.createdAt,
  };
}

export class TeacherService {
  /**
   * Submit a new teacher application.
   */
  async submitApplication(
    userId: string,
    input: ApplyTeacherInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    // Check if user is already a TEACHER
    const existingRoles = await prisma.userRole.findMany({
      where: { userId },
      include: { role: true },
    });

    const isAlreadyTeacher = existingRoles.some((r) => r.role.name === 'TEACHER');
    if (isAlreadyTeacher) {
      throw new BadRequestError('您已經具備教師身分，無需重複申請');
    }

    // Check if user already has an active application (PENDING / NEEDS_REVISION / RESUBMITTED)
    const activeApp = await prisma.teacherApplication.findFirst({
      where: {
        userId,
        status: { in: [...ACTIVE_APPLICATION_STATUSES] },
      },
    });

    if (activeApp) {
      const hint =
        activeApp.status === 'NEEDS_REVISION'
          ? '您有一筆「需要補件」的教師申請，請直接於原申請案補件重新送審'
          : '您已有一筆審核中的教師申請，請靜候管理員審核';
      throw new ConflictError(hint);
    }

    const application = await prisma.teacherApplication.create({
      data: {
        userId,
        schoolName: input.schoolName,
        subject: input.subject,
        reason: input.reason,
        proofUrl: input.proofUrl || null,
        status: 'PENDING',
      },
    });

    await appendTeacherReviewLogSafely(prisma, {
      applicationId: application.id,
      actorUserId: userId,
      actorRole: 'STUDENT',
      action: 'SUBMITTED',
      previousStatus: null,
      nextStatus: 'PENDING',
      note: '申請人送出教師資格申請',
      ipAddress,
      userAgent,
    });

    await logAuditEvent({
      userId,
      action: 'TEACHER_APPLICATION_SUBMITTED',
      details: { applicationId: application.id, school: input.schoolName },
      ipAddress,
      userAgent,
    });

    const applicant =
      typeof (prisma as any).user?.findUnique === 'function'
        ? await prisma.user
            .findUnique({ where: { id: userId }, select: { email: true, displayName: true } })
            .catch(() => null)
        : null;
    if (applicant?.email) {
      await persistentEmailService.notifySafely({
        userId,
        recipientEmail: applicant.email,
        templateCode: 'TEACHER_APPLICATION_SUBMITTED',
        persistedPayload: {
          displayName: applicant.displayName,
          schoolName: input.schoolName,
          subject: input.subject,
          applicationId: application.id,
        },
        referenceType: 'TEACHER_APPLICATION',
        referenceId: application.id,
        dedupeKey: `tapp_sub:${application.id}`,
      });
    }

    return application;
  }

  /**
   * Get the user's latest teacher application with safe document metadata & review history.
   */
  async getMyApplication(userId: string) {
    try {
      const application = await prisma.teacherApplication.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: {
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
              actor: { select: { id: true, displayName: true } },
            },
          },
        },
      });
      return application;
    } catch (err) {
      if (isMissingBatch02TableError(err)) {
        return prisma.teacherApplication.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        });
      }
      throw err;
    }
  }

  /**
   * List all teacher applications submitted by the current user (history).
   */
  async getMyApplications(userId: string) {
    try {
      return await prisma.teacherApplication.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: {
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
              actor: { select: { id: true, displayName: true } },
            },
          },
        },
      });
    } catch (err) {
      if (isMissingBatch02TableError(err)) {
        return prisma.teacherApplication.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        });
      }
      throw err;
    }
  }

  /**
   * Resubmit an application that is currently in NEEDS_REVISION status.
   */
  async resubmitApplication(
    userId: string,
    applicationId: string,
    input: ResubmitTeacherApplicationInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const application = await prisma.teacherApplication.findUnique({
      where: { id: applicationId },
    });

    if (!application) {
      throw new NotFoundError('找不到指定的教師身分申請記錄');
    }

    if (application.userId !== userId) {
      throw new ForbiddenError('權限不足：僅能補件修改自己的教師資格申請');
    }

    if (application.status !== 'NEEDS_REVISION') {
      throw new BadRequestError(
        `該申請目前狀態為 ${application.status}，僅有「需要補件 (NEEDS_REVISION)」狀態可重新送審`
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const transition = await tx.teacherApplication.updateMany({
        where: {
          id: applicationId,
          userId,
          status: 'NEEDS_REVISION',
        },
        data: {
          schoolName: input.schoolName,
          subject: input.subject,
          reason: input.reason,
          proofUrl: input.proofUrl || null,
          status: 'RESUBMITTED',
          revisionCount: { increment: 1 },
          revisionDueAt: null,
        },
      });

      if (transition.count !== 1) {
        throw new ConflictError('該申請狀態已變更，無法重複送出補件');
      }

      const refreshed = await tx.teacherApplication.findUnique({
        where: { id: applicationId },
      });

      await appendTeacherReviewLogSafely(tx, {
        applicationId,
        actorUserId: userId,
        actorRole: 'STUDENT',
        action: 'RESUBMITTED',
        previousStatus: 'NEEDS_REVISION',
        nextStatus: 'RESUBMITTED',
        note: input.revisionNote || '申請人已依審核意見完成補件並重新送審',
        ipAddress,
        userAgent,
      });

      await logAuditEvent({
        userId,
        action: 'TEACHER_APPLICATION_RESUBMITTED',
        details: {
          applicationId,
          revisionCount: refreshed?.revisionCount ?? (application.revisionCount ?? 0) + 1,
        },
        ipAddress,
        userAgent,
      });

      return refreshed;
    });

    const applicant =
      typeof (prisma as any).user?.findUnique === 'function'
        ? await prisma.user
            .findUnique({ where: { id: userId }, select: { email: true, displayName: true } })
            .catch(() => null)
        : null;

    if (applicant?.email && updated) {
      await persistentEmailService.notifySafely({
        userId,
        recipientEmail: applicant.email,
        templateCode: 'TEACHER_APPLICATION_SUBMITTED',
        subject: '[碼上學 CODE TO KNOW] 您的教師資格補件已重新送審',
        persistedPayload: {
          displayName: applicant.displayName,
          schoolName: updated.schoolName,
          subject: updated.subject,
          applicationId: updated.id,
          revisionCount: updated.revisionCount,
        },
        referenceType: 'TEACHER_APPLICATION',
        referenceId: applicationId,
        dedupeKey: `tapp_resub:${applicationId}:v${updated.revisionCount}`,
      });
    }

    return updated;
  }

  /**
   * Upload a private proof document (PDF/JPEG/PNG/WebP, <= 5 MB, max 3/app, Magic Bytes + SHA-256).
   */
  async uploadDocument(
    userId: string,
    applicationId: string,
    buffer: Buffer,
    declaredMime: string | undefined,
    originalFileName: string | undefined,
    ipAddress?: string,
    userAgent?: string
  ) {
    const application = await prisma.teacherApplication.findUnique({
      where: { id: applicationId },
    });

    if (!application) {
      throw new NotFoundError('找不到指定的教師身分申請記錄');
    }

    if (application.userId !== userId) {
      throw new ForbiddenError('權限不足：僅能為自己的教師資格申請上傳證明文件');
    }

    if (application.status !== 'PENDING' && application.status !== 'NEEDS_REVISION') {
      throw new BadRequestError(
        `申請狀態為 ${application.status} 時無法上傳證明文件，僅「待審核」或「需要補件」時允許上傳`
      );
    }

    const activeCount = await prisma.teacherVerificationDocument.count({
      where: { applicationId, status: 'ACTIVE' },
    });

    if (activeCount >= MAX_TEACHER_DOCS_PER_APP) {
      throw new BadRequestError(
        `每筆教師申請最多僅可上傳 ${MAX_TEACHER_DOCS_PER_APP} 份證明文件`,
        'MAX_DOCUMENTS_REACHED'
      );
    }

    const validated = validateTeacherDocumentBuffer(buffer, declaredMime, originalFileName);
    const bucket = env.TEACHER_DOCS_BUCKET;
    const storageKey = `applications/${applicationId}/${crypto.randomUUID()}.${validated.canonicalExtension}`;

    const storage = getTeacherDocumentStorage();
    await storage.uploadObject({
      bucket,
      storageKey,
      buffer,
      contentType: validated.mimeType,
    });

    try {
      const doc = await prisma.teacherVerificationDocument.create({
        data: {
          applicationId,
          uploaderUserId: userId,
          storageBucket: bucket,
          storageKey,
          originalFileName: validated.safeFileName,
          mimeType: validated.mimeType,
          fileSizeBytes: validated.fileSizeBytes,
          sha256Hash: validated.sha256Hash,
          status: 'ACTIVE',
        },
      });

      await appendTeacherReviewLogSafely(prisma, {
        applicationId,
        actorUserId: userId,
        actorRole: 'STUDENT',
        action: 'DOCUMENT_UPLOADED',
        previousStatus: application.status,
        nextStatus: application.status,
        note: `上傳證明文件：${validated.safeFileName}（${validated.mimeType}，${validated.fileSizeBytes} bytes）`,
        ipAddress,
        userAgent,
        metadata: { documentId: doc.id, sha256Hash: validated.sha256Hash },
      });

      await logAuditEvent({
        userId,
        action: 'TEACHER_DOCUMENT_UPLOADED',
        details: {
          applicationId,
          documentId: doc.id,
          mimeType: validated.mimeType,
          fileSizeBytes: validated.fileSizeBytes,
          sha256Hash: validated.sha256Hash,
        },
        ipAddress,
        userAgent,
      });

      return serializeSafeDocument(doc);
    } catch (dbErr) {
      await storage.deleteObject({ bucket, storageKey }).catch(() => undefined);
      throw dbErr;
    }
  }

  /**
   * Generate a short-lived (<= 120s) Signed URL for a private proof document.
   * Strictly enforces Owner OR ADMIN/PLATFORM_ADMIN (blocks other students & SYSTEM_OPERATOR)
   * and logs every view to both TeacherApplicationReviewLog and AuditLog.
   */
  async getDocumentViewUrl(
    actor: { id: string; roles: string[] },
    applicationId: string,
    docId: string,
    ipAddress?: string,
    userAgent?: string,
    requestedTtlSeconds = MAX_SIGNED_URL_TTL_SECONDS
  ) {
    const doc = await prisma.teacherVerificationDocument.findFirst({
      where: {
        id: docId,
        applicationId,
      },
      include: {
        application: {
          select: {
            id: true,
            userId: true,
            status: true,
          },
        },
      },
    });

    if (!doc) {
      throw new NotFoundError('找不到指定的教師證明文件');
    }

    const isOwner = doc.application.userId === actor.id;
    const isReviewerAdmin =
      actor.roles.includes('ADMIN') || actor.roles.includes('PLATFORM_ADMIN');

    if (!isOwner && !isReviewerAdmin) {
      throw new ForbiddenError('權限不足：僅申請本人或平台審核管理員可檢視證明文件');
    }

    if (doc.status !== 'ACTIVE') {
      throw new BadRequestError(
        '該證明文件已依資料保留政策清理或失效，無法再檢視',
        'DOCUMENT_PURGED'
      );
    }

    if (
      !doc.storageKey.startsWith(`applications/${applicationId}/`) ||
      doc.storageKey.includes('..')
    ) {
      throw new ForbiddenError('安全防護：證明文件儲存路徑異常，已拒絕存取');
    }

    const ttlSeconds = Math.min(
      Math.max(1, Math.floor(requestedTtlSeconds)),
      MAX_SIGNED_URL_TTL_SECONDS
    );

    const storage = getTeacherDocumentStorage();
    const signed = await storage.createSignedUrl({
      bucket: doc.storageBucket,
      storageKey: doc.storageKey,
      expiresInSeconds: ttlSeconds,
    });

    const viewerRole = isReviewerAdmin && !isOwner ? 'ADMIN' : 'APPLICANT';

    await appendTeacherReviewLogSafely(prisma, {
      applicationId,
      actorUserId: actor.id,
      actorRole: actor.roles.includes('PLATFORM_ADMIN')
        ? 'PLATFORM_ADMIN'
        : actor.roles.includes('ADMIN')
          ? 'ADMIN'
          : 'STUDENT',
      action: 'DOCUMENT_VIEWED',
      previousStatus: doc.application.status,
      nextStatus: doc.application.status,
      note: `${viewerRole === 'ADMIN' ? '審核管理員' : '申請人'}透過限時連結（${ttlSeconds} 秒）檢視證明文件：${doc.originalFileName}`,
      ipAddress,
      userAgent,
      metadata: { documentId: doc.id, ttlSeconds },
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'TEACHER_DOCUMENT_VIEWED',
      details: {
        applicationId,
        documentId: doc.id,
        sha256Hash: doc.sha256Hash,
        viewerRole,
        expiresInSeconds: signed.expiresInSeconds,
      },
      ipAddress,
      userAgent,
    });

    return {
      documentId: doc.id,
      applicationId: doc.applicationId,
      originalFileName: doc.originalFileName,
      mimeType: doc.mimeType,
      signedUrl: signed.signedUrl,
      expiresInSeconds: signed.expiresInSeconds,
      expiresAt: signed.expiresAt,
    };
  }

  /**
   * Read the authenticated teacher's own TeacherProfile (falls back cleanly from latest APPROVED application).
   */
  async getMyProfile(userId: string) {
    const profile = await prisma.teacherProfile.findUnique({
      where: { userId },
    });

    if (profile) {
      return profile;
    }

    const latestApproved = await prisma.teacherApplication.findFirst({
      where: { userId, status: 'APPROVED' },
      orderBy: { updatedAt: 'desc' },
    });

    if (!latestApproved) {
      return null;
    }

    return prisma.teacherProfile.upsert({
      where: { userId },
      create: {
        userId,
        schoolName: latestApproved.schoolName,
        department: latestApproved.subject,
        title: null,
        isVerified: true,
      },
      update: {},
    });
  }

  /**
   * Update the authenticated teacher's own TeacherProfile (schoolName, department, title).
   * Strictly scoped to req.user.id — cannot escalate verification flag or edit another teacher.
   */
  async updateMyProfile(
    userId: string,
    input: UpdateTeacherProfileInput,
    ipAddress?: string,
    userAgent?: string
  ) {
    const cleanSchool = input.schoolName.trim();
    const cleanDept = input.department.trim();
    const cleanTitle = input.title && input.title.trim().length > 0 ? input.title.trim() : null;

    const existing = await prisma.teacherProfile.findUnique({
      where: { userId },
    });

    const profile = await prisma.teacherProfile.upsert({
      where: { userId },
      create: {
        userId,
        schoolName: cleanSchool,
        department: cleanDept,
        title: cleanTitle,
        isVerified: true,
      },
      update: {
        schoolName: cleanSchool,
        department: cleanDept,
        title: cleanTitle,
      },
    });

    await logAuditEvent({
      userId,
      action: 'TEACHER_PROFILE_SELF_UPDATED',
      details: {
        profileId: profile.id,
        previousSchoolName: existing?.schoolName ?? null,
        schoolName: profile.schoolName,
        department: profile.department,
        title: profile.title,
      },
      ipAddress,
      userAgent,
    });

    return profile;
  }
}

export const teacherService = new TeacherService();
