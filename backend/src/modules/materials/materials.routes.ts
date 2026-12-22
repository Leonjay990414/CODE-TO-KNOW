import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { ok, fail } from '../../middleware/error.js';
import { authenticate, verifyCsrf } from '../../middleware/auth.js';
import { sha256 } from '../../utils/crypto.js';

export const materialsRoutes = Router();

const ALLOWED_TYPES = ['PDF', 'DOCX', 'PPTX', 'XLSX', 'TXT', 'IMAGE'] as const;

function splitIntoChunks(text: string, maxLen = 400): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  const paragraphs = cleaned.split(/\n{2,}/);
  const chunks: string[] = [];
  let buf = '';
  for (const p of paragraphs) {
    if ((buf + '\n' + p).length > maxLen && buf.trim()) {
      chunks.push(buf.trim());
      buf = p;
    } else {
      buf = buf ? `${buf}\n${p}` : p;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.slice(0, 60);
}

function extractCandidateQuestionsFromText(text: string, materialTitle: string) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 6);

  const candidates: Array<{
    stem: string;
    type: 'SINGLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER';
    options: Array<{ label: string; text: string; isCorrect: boolean }>;
    correctAnswer: string;
    explanation: string;
    chapter: string;
    sourcePage: number;
    sourceExcerpt: string;
  }> = [];

  for (let i = 0; i < lines.length && candidates.length < 15; i++) {
    const line = lines[i];
    if (line.endsWith('？') || line.endsWith('?') || /^\d+[\.、\)]/.test(line)) {
      const next = lines[i + 1] || '依教材重點整理';
      candidates.push({
        stem: line.replace(/^\d+[\.、\)]\s*/, ''),
        type: 'SHORT_ANSWER',
        options: [],
        correctAnswer: next,
        explanation: `節錄自教材《${materialTitle}》第 1 頁：${next}`,
        chapter: materialTitle.slice(0, 24) || '教材重點',
        sourcePage: 1,
        sourceExcerpt: line.slice(0, 180),
      });
    }
  }

  if (candidates.length === 0 && text.trim().length > 0) {
    const firstSentence = text.trim().split(/[。！？\n]/)[0]?.trim() || materialTitle;
    candidates.push({
      stem: `請說明「${firstSentence.slice(0, 60)}」的核心概念與重點。`,
      type: 'SHORT_ANSWER',
      options: [],
      correctAnswer: text.trim().slice(0, 200),
      explanation: `來源教材《${materialTitle}》摘要整理，請人工確認題幹與標準答案。`,
      chapter: materialTitle.slice(0, 24) || '核心概念',
      sourcePage: 1,
      sourceExcerpt: text.trim().slice(0, 180),
    });
  }

  return candidates;
}

materialsRoutes.get('/', authenticate, async (req, res, next) => {
  try {
    const materials = await prisma.learningMaterial.findMany({
      where: {
        OR: [{ ownerId: req.auth!.profileId }, { visibility: 'PUBLIC' }],
      },
      include: {
        files: {
          select: { id: true, originalName: true, mimeType: true, sizeBytes: true, sha256: true, createdAt: true },
        },
        _count: { select: { questions: true, versions: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
    return ok(req, res, { materials });
  } catch (err) {
    return next(err);
  }
});

materialsRoutes.post('/', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(1).max(160),
      description: z.string().max(500).optional(),
      subject: z.string().min(1).max(80).default('一般學科'),
      sourceType: z.enum(ALLOWED_TYPES).default('TXT'),
      visibility: z.enum(['PRIVATE', 'CLASS', 'PUBLIC']).default('PRIVATE'),
      originalName: z.string().min(1).max(200).default('material.txt'),
      mimeType: z.string().min(1).max(120).default('text/plain'),
      contentText: z.string().optional(),
      base64Content: z.string().optional(),
      pageCount: z.number().int().min(1).max(2000).default(1),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return fail(req, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || '教材格式錯誤');
    }

    const d = parsed.data;
    const rawBuffer = d.base64Content
      ? Buffer.from(d.base64Content, 'base64')
      : Buffer.from(d.contentText || '', 'utf8');

    if (rawBuffer.byteLength > 20 * 1024 * 1024) {
      return fail(req, res, 413, 'FILE_TOO_LARGE', '單一教材檔案不可超過 20MB');
    }

    const fileSha = sha256(rawBuffer);
    const extractedText =
      d.contentText?.trim() ||
      (d.sourceType === 'TXT' ? rawBuffer.toString('utf8').trim() : `[已上傳 ${d.sourceType} 檔案：${d.originalName}]`);

    const storageDir = path.resolve(process.cwd(), env.ZHIQ_STORAGE_DIR, req.auth!.profileId);
    fs.mkdirSync(storageDir, { recursive: true });
    const safeName = d.originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const objectKey = `${req.auth!.profileId}/${Date.now()}-${safeName}`;
    fs.writeFileSync(path.join(storageDir, `${Date.now()}-${safeName}`), rawBuffer);

    const material = await prisma.$transaction(async (tx) => {
      const created = await tx.learningMaterial.create({
        data: {
          ownerId: req.auth!.profileId,
          title: d.title.trim(),
          description: d.description?.trim() || null,
          subject: d.subject.trim(),
          sourceType: d.sourceType,
          visibility: d.visibility,
          status: extractedText ? 'PARSED' : 'UPLOADED',
          extractedText,
          pageCount: d.pageCount,
          files: {
            create: {
              storageKey: objectKey,
              mimeType: d.mimeType,
              originalName: d.originalName,
              sizeBytes: rawBuffer.byteLength,
              sha256: fileSha,
            },
          },
          versions: {
            create: {
              versionNumber: 1,
              changeNote: '初始匯入版本',
              extractedText,
              createdById: req.auth!.profileId,
            },
          },
          processingJobs: {
            create: {
              status: 'COMPLETED',
              ocrUsed: d.sourceType === 'IMAGE',
              startedAt: new Date(),
              completedAt: new Date(),
            },
          },
        },
        include: { files: true, versions: true },
      });

      await tx.storageRecord.create({
        data: {
          ownerId: req.auth!.profileId,
          objectKey,
          mimeType: d.mimeType,
          sizeBytes: rawBuffer.byteLength,
          sha256: fileSha,
        },
      });

      const chunks = splitIntoChunks(extractedText);
      if (chunks.length > 0) {
        await tx.ragSource.createMany({
          data: chunks.map((chunk, idx) => ({
            materialId: created.id,
            chunkIndex: idx,
            content: chunk,
            pageNumber: 1,
          })),
        });
      }

      return created;
    });

    return ok(req, res, { material }, 201, '教材匯入並解析完成');
  } catch (err) {
    return next(err);
  }
});

materialsRoutes.post('/:id/extract-questions', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const schema = z.object({
      bankId: z.string().uuid().optional(),
      bankTitle: z.string().min(1).max(120).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return fail(req, res, 400, 'VALIDATION_ERROR', '參數錯誤');

    const material = await prisma.learningMaterial.findUnique({ where: { id: req.params.id } });
    if (!material) return fail(req, res, 404, 'NOT_FOUND', '找不到教材');
    if (material.ownerId !== req.auth!.profileId && req.auth!.role !== 'ADMIN') {
      return fail(req, res, 403, 'FORBIDDEN', '無權限操作他人教材');
    }

    let bankId = parsed.data.bankId;
    if (bankId) {
      const bank = await prisma.questionBank.findUnique({ where: { id: bankId } });
      if (!bank || (bank.ownerId !== req.auth!.profileId && req.auth!.role !== 'ADMIN')) {
        return fail(req, res, 403, 'FORBIDDEN', '無權限寫入此題庫');
      }
    } else {
      const newBank = await prisma.questionBank.create({
        data: {
          ownerId: req.auth!.profileId,
          title: parsed.data.bankTitle?.trim() || `${material.title} — 候選題庫`,
          subject: material.subject,
          visibility: 'PRIVATE',
        },
      });
      bankId = newBank.id;
    }

    const candidates = extractCandidateQuestionsFromText(
      material.extractedText || material.title,
      material.title
    );

    const createdQuestions = await prisma.$transaction(async (tx) => {
      const list = [];
      for (const c of candidates) {
        const q = await tx.question.create({
          data: {
            bankId: bankId!,
            materialId: material.id,
            type: c.type,
            stem: c.stem,
            chapter: c.chapter,
            sourcePage: c.sourcePage,
            sourceExcerpt: c.sourceExcerpt,
            reviewStatus: 'PENDING_REVIEW',
            contentHash: sha256(`${c.stem}|${c.correctAnswer}`),
            answer: { create: { correctAnswer: c.correctAnswer } },
            explanation: { create: { explanation: c.explanation } },
            sources: {
              create: {
                materialId: material.id,
                pageNumber: c.sourcePage,
                quote: c.sourceExcerpt,
              },
            },
          },
          include: { answer: true, explanation: true },
        });
        list.push(q);
      }

      await tx.questionImportJob.create({
        data: {
          bankId: bankId!,
          materialId: material.id,
          ownerId: req.auth!.profileId,
          status: 'PENDING_REVIEW',
          candidateCount: list.length,
        },
      });

      return list;
    });

    return ok(
      req,
      res,
      {
        bankId,
        candidateCount: createdQuestions.length,
        candidates: createdQuestions,
      },
      201,
      '已產生待審核候選題目（需經人工確認後才會寫入正式題庫）'
    );
  } catch (err) {
    return next(err);
  }
});

materialsRoutes.delete('/:id', authenticate, verifyCsrf, async (req, res, next) => {
  try {
    const material = await prisma.learningMaterial.findUnique({ where: { id: req.params.id } });
    if (!material) return fail(req, res, 404, 'NOT_FOUND', '找不到教材');
    if (material.ownerId !== req.auth!.profileId && req.auth!.role !== 'ADMIN') {
      return fail(req, res, 403, 'FORBIDDEN', '無權限刪除此教材');
    }
    await prisma.learningMaterial.delete({ where: { id: material.id } });
    return ok(req, res, { deleted: true });
  } catch (err) {
    return next(err);
  }
});
