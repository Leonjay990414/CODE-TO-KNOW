import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../../config/database.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/errors.js';
import { hasAdminOverrideRole, OwnershipActor } from '../../utils/ownership.js';
import { logAuditEvent } from '../../utils/audit.js';
import {
  detectMimeFromMagicBytes,
  MAX_TEACHER_DOC_BYTES,
} from '../../services/teacher-document-storage.service.js';

const STORAGE_DIR = path.resolve(process.cwd(), 'storage/teacher-attachments');

export const ALLOWED_TEACHER_ATTACHMENT_EXTS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.txt',
  '.csv',
  '.json',
]);

function isSafeUtf8TextBuffer(buffer: Buffer): boolean {
  if (buffer.includes(0x00)) return false; // Binary executable / NUL bytes
  const sample = buffer.toString('utf8');
  if (sample.includes('\uFFFD')) return false;
  // Block executable script payloads even in text attachments
  if (/<script\b|javascript:|onerror\s*=/i.test(sample)) {
    return false;
  }
  return true;
}

export function resolveSafeAttachmentMimeAndExt(
  buffer: Buffer,
  originalFileName: string
): { mimeType: string; ext: string } {
  const magicMime = detectMimeFromMagicBytes(buffer);
  if (magicMime) {
    const ext =
      magicMime === 'application/pdf'
        ? 'pdf'
        : magicMime === 'image/png'
          ? 'png'
          : magicMime === 'image/jpeg'
            ? 'jpg'
            : 'webp';
    return { mimeType: magicMime, ext };
  }

  const extWithDot = path.extname(originalFileName).toLowerCase();
  if (extWithDot === '.txt' || extWithDot === '.csv' || extWithDot === '.json') {
    if (!isSafeUtf8TextBuffer(buffer)) {
      throw new BadRequestError('文字檔案包含無效編碼或不允許的可執行腳本標籤，已拒絕上傳');
    }
    const mimeType =
      extWithDot === '.csv'
        ? 'text/csv; charset=utf-8'
        : extWithDot === '.json'
          ? 'application/json; charset=utf-8'
          : 'text/plain; charset=utf-8';
    return { mimeType, ext: extWithDot.slice(1) };
  }

  throw new BadRequestError(
    '僅支援 PDF、PNG、JPG、WEBP 或純文字/CSV/JSON 教學素材（拒絕未經允許或偽裝格式）'
  );
}

export class TeacherAttachmentService {
  async listAttachments(actor: OwnershipActor, scopePaperId?: string) {
    const isAdmin = hasAdminOverrideRole(actor.roles);
    const rows = await prisma.adminManagedResource.findMany({
      where: {
        category: 'TEACHER_EXAM_ATTACHMENT',
        isActive: true,
        ...(isAdmin ? {} : { updatedById: actor.id }),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return rows
      .map((r) => {
        let meta: { examPaperId?: string | null; sha256?: string } = {};
        try {
          if (r.notes) meta = JSON.parse(r.notes);
        } catch {}
        return {
          id: r.id,
          resourceKey: r.resourceKey,
          fileName: r.fileName,
          mimeType: r.mimeType,
          fileSizeBytes: r.fileSizeBytes,
          examPaperId: meta.examPaperId || null,
          sha256: meta.sha256 || null,
          createdAt: r.createdAt,
        };
      })
      .filter((item) => !scopePaperId || item.examPaperId === scopePaperId);
  }

  async uploadAttachment(
    actor: OwnershipActor,
    input: {
      buffer: Buffer;
      originalFileName: string;
      examPaperId?: string | null;
      ipAddress?: string;
      userAgent?: string;
    }
  ) {
    if (!Buffer.isBuffer(input.buffer) || input.buffer.length === 0) {
      throw new BadRequestError('請選擇有效的非空檔案進行上傳');
    }
    if (input.buffer.length > MAX_TEACHER_DOC_BYTES) {
      throw new BadRequestError('單檔大小不可超過 5 MB');
    }

    const safeOriginalName = path.basename(input.originalFileName || 'attachment.pdf').slice(0, 140);
    const { mimeType, ext } = resolveSafeAttachmentMimeAndExt(input.buffer, safeOriginalName);
    const sha256 = crypto.createHash('sha256').update(input.buffer).digest('hex');
    const fileId = crypto.randomUUID();
    const storageKey = `${actor.id}/${fileId}.${ext}`;
    const fullDiskPath = path.resolve(STORAGE_DIR, storageKey);
    if (!fullDiskPath.startsWith(STORAGE_DIR + path.sep)) {
      throw new BadRequestError('非法儲存路徑');
    }

    await fs.mkdir(path.dirname(fullDiskPath), { recursive: true });
    await fs.writeFile(fullDiskPath, input.buffer);

    const record = await prisma.adminManagedResource.create({
      data: {
        resourceKey: `teacher-attachment-${fileId}`,
        domain: 'THEORY',
        subjectCode: '17300',
        title: safeOriginalName,
        category: 'TEACHER_EXAM_ATTACHMENT',
        fileName: safeOriginalName,
        mimeType,
        fileSizeBytes: input.buffer.length,
        versionTag: '1.0',
        isActive: true,
        storageKey,
        notes: JSON.stringify({
          examPaperId: input.examPaperId || null,
          ownerId: actor.id,
          sha256,
        }),
        updatedById: actor.id,
      },
    });

    await logAuditEvent({
      userId: actor.id,
      action: 'TEACHER_ATTACHMENT_UPLOADED',
      details: {
        attachmentId: record.id,
        fileName: safeOriginalName,
        mimeType,
        fileSizeBytes: input.buffer.length,
        examPaperId: input.examPaperId || null,
      },
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });

    return {
      id: record.id,
      fileName: record.fileName,
      mimeType: record.mimeType,
      fileSizeBytes: record.fileSizeBytes,
      examPaperId: input.examPaperId || null,
      sha256,
      createdAt: record.createdAt,
    };
  }

  async downloadAttachment(actor: OwnershipActor, attachmentId: string) {
    const record = await prisma.adminManagedResource.findFirst({
      where: {
        id: attachmentId,
        category: 'TEACHER_EXAM_ATTACHMENT',
        isActive: true,
      },
    });
    if (!record || !record.storageKey) {
      throw new NotFoundError('找不到指定的教學附件');
    }

    const isAdmin = hasAdminOverrideRole(actor.roles);
    if (!isAdmin && record.updatedById !== actor.id) {
      throw new ForbiddenError('權限不足：此教學附件受教師隱私保護，僅擁有者或管理員可下載');
    }

    const fullPath = path.resolve(STORAGE_DIR, record.storageKey);
    if (!fullPath.startsWith(STORAGE_DIR + path.sep)) {
      throw new BadRequestError('儲存路徑驗證失敗');
    }

    const buffer = await fs.readFile(fullPath).catch(() => {
      throw new NotFoundError('附件實體檔案遺失或已被移除');
    });

    return {
      fileName: record.fileName,
      mimeType: record.mimeType,
      buffer,
    };
  }

  async deleteAttachment(actor: OwnershipActor, attachmentId: string) {
    const record = await prisma.adminManagedResource.findFirst({
      where: {
        id: attachmentId,
        category: 'TEACHER_EXAM_ATTACHMENT',
        isActive: true,
      },
    });
    if (!record) {
      throw new NotFoundError('找不到指定的教學附件');
    }
    const isAdmin = hasAdminOverrideRole(actor.roles);
    if (!isAdmin && record.updatedById !== actor.id) {
      throw new ForbiddenError('權限不足：僅附件擁有者或管理員可刪除');
    }

    await prisma.adminManagedResource.update({
      where: { id: record.id },
      data: { isActive: false },
    });

    if (record.storageKey) {
      const fullPath = path.resolve(STORAGE_DIR, record.storageKey);
      if (fullPath.startsWith(STORAGE_DIR + path.sep)) {
        await fs.unlink(fullPath).catch(() => {});
      }
    }

    return { id: record.id, deleted: true };
  }
}

export const teacherAttachmentService = new TeacherAttachmentService();
