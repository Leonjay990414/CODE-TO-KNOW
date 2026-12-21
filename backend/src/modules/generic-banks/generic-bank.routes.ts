/**
 * 智慧題庫平台 — 通用題庫與 AI 審核 API 路由
 * 所有持久化操作統一透過 QuestionBankRepository 介面執行，絕不混用雙重儲存。
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate.js';
import { verifyDatabaseConnectionWithRetry } from '../../config/database.js';
import {
  registerPostgresQuestionBankRepository,
  resolveQuestionBankRepository,
  type BankPersistenceMode,
} from './generic-bank.repository.js';
import { postgresQuestionBankRepository } from './postgres-bank.repository.js';

registerPostgresQuestionBankRepository(postgresQuestionBankRepository);

const createBankSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().max(1000).optional(),
  subject: z.string().trim().min(1).max(80),
  visibility: z.enum(['private', 'classroom', 'public']).optional(),
  classroomId: z.string().trim().min(1).max(120).nullable().optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
});

const questionSchema = z.object({
  content: z.string().trim().min(3).max(4000),
  questionType: z.enum([
    'SINGLE_CHOICE',
    'MULTIPLE_CHOICE',
    'TRUE_FALSE',
    'FILL_IN_BLANK',
    'SHORT_ANSWER',
    'ESSAY',
  ]),
  options: z
    .array(z.object({ key: z.enum(['A', 'B', 'C', 'D']), text: z.string().min(1).max(1000) }))
    .max(4)
    .optional(),
  correctAnswer: z.string().trim().min(1).max(2000),
  explanation: z.string().max(4000).optional(),
  category: z.string().max(80).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  tags: z.array(z.string().max(40)).max(20).optional(),
  sourceMaterial: z.string().max(200).optional(),
  sourcePage: z.number().int().positive().nullable().optional(),
});

const generateCandidatesSchema = z.object({
  materialName: z.string().trim().min(1).max(200),
  materialText: z.string().trim().min(10).max(20000),
  sourcePage: z.number().int().positive().nullable().optional(),
  category: z.string().max(80).optional(),
  count: z.number().int().min(1).max(5).optional(),
});

function actorFromReq(req: Request) {
  return {
    userId: req.user!.id,
    roles: req.user!.roles || [],
    classroomIds: [],
  };
}

function buildPersistenceMeta(mode: BankPersistenceMode) {
  return {
    persistenceMode: mode,
    notice:
      mode === 'POSTGRESQL_PRISMA'
        ? '已啟用 PostgreSQL + Prisma 正式持久化儲存。'
        : '目前使用本機測試／暫存持久化模式（未設定 USE_POSTGRES_BANK_REPO=true）。',
  };
}

async function assertRepoReady() {
  return resolveQuestionBankRepository(async () => {
    const res = await verifyDatabaseConnectionWithRetry({ maxAttempts: 1 });
    return res.connected;
  });
}

export const genericBankRoutes = Router();

genericBankRoutes.get('/', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const banks = await repo.listBanks(actorFromReq(req), {
      subject: typeof req.query.subject === 'string' ? req.query.subject : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    res.json({ success: true, data: { banks, isEmpty: banks.length === 0, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.post('/', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const parsed = createBankSchema.parse(req.body);
    const bank = await repo.createBank(actorFromReq(req), parsed);
    res.status(201).json({ success: true, data: { bank, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.get('/:bankId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const detail = await repo.getBankDetail(actorFromReq(req), req.params.bankId, {
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      tag: typeof req.query.tag === 'string' ? req.query.tag : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    res.json({ success: true, data: { ...detail, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.patch('/:bankId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const parsed = createBankSchema.partial().parse(req.body);
    const bank = await repo.updateBank(actorFromReq(req), req.params.bankId, parsed);
    res.json({ success: true, data: { bank, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.delete('/:bankId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    await repo.deleteBank(actorFromReq(req), req.params.bankId);
    res.json({ success: true, data: { deleted: true, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.post('/:bankId/questions', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const parsed = questionSchema.parse(req.body);
    const question = await repo.addQuestion(actorFromReq(req), req.params.bankId, parsed);
    res.status(201).json({ success: true, data: { question, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.patch('/:bankId/questions/:questionId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const parsed = questionSchema.partial().parse(req.body);
    const question = await repo.updateQuestion(
      actorFromReq(req),
      req.params.bankId,
      req.params.questionId,
      parsed
    );
    res.json({ success: true, data: { question, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.delete('/:bankId/questions/:questionId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    await repo.deleteQuestion(actorFromReq(req), req.params.bankId, req.params.questionId);
    res.json({ success: true, data: { deleted: true, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.post('/:bankId/import', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const items = z.array(questionSchema).min(1).max(200).parse(req.body?.items);
    const summary = await repo.batchImportQuestions(actorFromReq(req), req.params.bankId, items);
    res.json({ success: true, data: { ...summary, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.get('/:bankId/export', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const payload = await repo.exportBank(actorFromReq(req), req.params.bankId);
    res.json({ success: true, data: { ...payload, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.post('/:bankId/generate-candidates', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const parsed = generateCandidatesSchema.parse(req.body);
    const result = await repo.generateCandidateQuestions(
      actorFromReq(req),
      req.params.bankId,
      parsed
    );
    res.status(201).json({ success: true, data: { ...result, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.post('/:bankId/upload-material', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const uploadSchema = z.object({
      fileName: z.string().trim().min(1).max(200),
      mimeType: z.string().max(120).optional(),
      sizeBytes: z.number().int().nonnegative().optional(),
      contentBase64: z.string().optional(),
      textContent: z.string().optional(),
      pdfMeta: z
        .object({
          pageCount: z.number().int().nonnegative().optional(),
          hasTextLayer: z.boolean().optional(),
          textContent: z.string().optional(),
          extractError: z.string().max(500).optional(),
        })
        .optional(),
      category: z.string().max(80).optional(),
      count: z.number().int().min(1).max(5).optional(),
    });
    const parsed = uploadSchema.parse(req.body);
    const result = await repo.uploadAndParseMaterial(
      actorFromReq(req),
      req.params.bankId,
      parsed
    );
    res.status(201).json({ success: true, data: { ...result, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.post('/:bankId/candidates/:candidateId/approve', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    const question = await repo.approveCandidate(
      actorFromReq(req),
      req.params.bankId,
      req.params.candidateId
    );
    res.status(201).json({ success: true, data: { question, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});

genericBankRoutes.delete('/:bankId/candidates/:candidateId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const repo = await assertRepoReady();
    await repo.rejectCandidate(
      actorFromReq(req),
      req.params.bankId,
      req.params.candidateId
    );
    res.json({ success: true, data: { rejected: true, ...buildPersistenceMeta(repo.mode) } });
  } catch (err) {
    next(err);
  }
});
