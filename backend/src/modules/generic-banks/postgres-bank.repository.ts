/**
 * 智慧題庫平台 — PostgresQuestionBankRepository（Prisma Transaction 版）
 *
 * 設計重點：
 * 1. 重用既有 Prisma 模型：User、Class、ClassEnrollment、Subject、Question、QuestionOption。
 * 2. 配合 Additive-Only Migration（QuestionBank、QuestionBankItem、QuestionBankCandidate）。
 * 3. 所有題庫 CRUD、教材解析入庫、AI 候選題審核與交易回滾皆透過統一 QuestionBankRepository 介面執行。
 */

import crypto from 'node:crypto';
import { prisma as defaultPrisma } from '../../config/database.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors.js';
import {
  classifyMaterial,
  detectDuplicateQuestions,
  extractKnowledgePoints,
  summarizeMaterial,
  validateAnswerWithSource,
} from '../ai/ai-analysis-engine.js';
import {
  generateWithAiAdapter,
  type SecretProviderAdapter,
} from '../ai/providers/ai-provider.adapter.js';
import {
  parseMaterialBuffer,
  type DetectedFormat,
  type MaterialParseStatus,
} from '../materials/material-parser.js';
import type {
  ActorContext,
  AiProviderCategory,
  BankQuestionOption,
  BankQuestionRecord,
  BankVisibility,
  CandidateQuestionRecord,
  GenericQuestionBankStore,
  GenericQuestionType,
  QuestionBankRecord,
} from './generic-bank.service.js';
import type { QuestionBankRepository } from './generic-bank.repository.js';

export interface PrismaLikeClient {
  $transaction: <T>(fn: (tx: PrismaLikeClient) => Promise<T>) => Promise<T>;
  questionBank?: {
    findMany: (args: any) => Promise<any[]>;
    findUnique: (args: any) => Promise<any | null>;
    create: (args: any) => Promise<any>;
    update: (args: any) => Promise<any>;
    delete: (args: any) => Promise<any>;
  };
  questionBankItem?: {
    findMany: (args: any) => Promise<any[]>;
    findFirst: (args: any) => Promise<any | null>;
    create: (args: any) => Promise<any>;
    delete: (args: any) => Promise<any>;
  };
  question?: {
    findFirst?: (args: any) => Promise<any | null>;
    findUnique?: (args: any) => Promise<any | null>;
    create: (args: any) => Promise<any>;
    update: (args: any) => Promise<any>;
    delete: (args: any) => Promise<any>;
  };
  questionOption?: {
    createMany: (args: any) => Promise<any>;
    deleteMany?: (args: any) => Promise<any>;
  };
  subject?: {
    findFirst: (args: any) => Promise<any | null>;
    create: (args: any) => Promise<any>;
  };
  certification?: {
    findFirst: (args: any) => Promise<any | null>;
    create: (args: any) => Promise<any>;
  };
  questionBankCandidate?: {
    findMany?: (args: any) => Promise<any[]>;
    findUnique: (args: any) => Promise<any | null>;
    create?: (args: any) => Promise<any>;
    update: (args: any) => Promise<any>;
  };
  classEnrollment?: {
    findMany: (args: any) => Promise<Array<{ classId: string }>>;
  };
}

function isAdmin(roles: string[]): boolean {
  return roles.some((r) => ['ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'].includes(r));
}

function mapDbBankToRecord(row: any): QuestionBankRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    subject: row.subject,
    visibility: (row.visibility || 'private') as BankVisibility,
    classroomId: row.classroomId ?? null,
    ownerId: row.ownerId,
    tags: Array.isArray(row.tagsJson) ? row.tagsJson : Array.isArray(row.tags) ? row.tags : [],
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
  };
}

function mapDbQuestionToRecord(bankId: string, row: any): BankQuestionRecord {
  const options: BankQuestionOption[] = Array.isArray(row.options)
    ? row.options.map((o: any) => ({ key: o.key, text: o.text }))
    : [];
  const diffRaw = String(row.difficulty || 'medium').toLowerCase();
  const difficulty: 'easy' | 'medium' | 'hard' =
    diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';

  return {
    id: row.id,
    bankId,
    content: row.questionText || row.content || '',
    questionType: (row.questionType || 'SHORT_ANSWER') as GenericQuestionType,
    options,
    correctAnswer: row.correctAnswer || '',
    explanation: row.explanation || '',
    category: row.categoryTag || row.category || '未分類',
    difficulty,
    tags: [],
    sourceMaterial: row.sourceName || undefined,
    sourcePage: null,
    status: 'ACTIVE',
    version: row.version ?? 1,
    createdBy: bankId,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : new Date().toISOString(),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : new Date().toISOString(),
  };
}

function mapDbCandidateToRecord(row: any): CandidateQuestionRecord {
  const providerCategory = (row.providerCategory || 'LOCAL_RAG_FALLBACK') as AiProviderCategory;
  const usedFallback = providerCategory === 'LOCAL_RAG_FALLBACK';
  return {
    id: row.id,
    bankId: row.bankId,
    content: row.content,
    questionType: (row.questionType || 'SHORT_ANSWER') as GenericQuestionType,
    options: Array.isArray(row.optionsJson) ? row.optionsJson : Array.isArray(row.options) ? row.options : [],
    correctAnswer: row.correctAnswer,
    explanation: row.explanation || '',
    category: row.category || '未分類',
    difficulty: row.difficulty === 'easy' || row.difficulty === 'hard' ? row.difficulty : 'medium',
    tags: ['AI生成', '待審核'],
    sourceMaterial: row.sourceMaterial,
    sourcePage: row.sourcePage ?? null,
    sourceSegment: row.sourceSegment ?? null,
    confidence: typeof row.confidence === 'number' ? row.confidence : 0.5,
    status: (row.status || 'PENDING_REVIEW') as CandidateQuestionRecord['status'],
    generatedByProvider: usedFallback ? 'LOCAL_RAG_FALLBACK' : 'GEMINI',
    providerCategory,
    usedFallback,
    qualityReport: {
      isQuestionComplete: String(row.content || '').length >= 8,
      hasSourceCitation: Boolean(row.sourceMaterial),
      hasDuplicateOptions: false,
      isDuplicateInBank: false,
      needsManualVerification: usedFallback,
      warnings: usedFallback ? ['使用離線回退引擎產生，須人工核對題意與答案。'] : [],
    },
    createdBy: row.createdBy,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

export class PostgresQuestionBankRepository implements QuestionBankRepository {
  readonly mode = 'POSTGRESQL_PRISMA' as const;

  constructor(private readonly db: PrismaLikeClient = defaultPrisma as unknown as PrismaLikeClient) {}

  private assertBankModelReady(): NonNullable<PrismaLikeClient['questionBank']> {
    if (!this.db.questionBank) {
      throw new BadRequestError(
        'PostgreSQL 尚未套用 QuestionBank Additive-Only Migration，請先完成資料庫遷移後再啟用。'
      );
    }
    return this.db.questionBank;
  }

  private assertCanRead(bank: QuestionBankRecord, actor: ActorContext, enrolledClassIds?: string[]): void {
    if (isAdmin(actor.roles)) return;
    if (bank.visibility === 'public') return;
    if (bank.ownerId === actor.userId) return;
    const classIds = enrolledClassIds ?? actor.classroomIds ?? [];
    if (bank.visibility === 'classroom' && bank.classroomId && classIds.includes(bank.classroomId)) {
      return;
    }
    throw new ForbiddenError('您沒有權限檢視此題庫。');
  }

  private assertCanWrite(bank: QuestionBankRecord, actor: ActorContext): void {
    if (isAdmin(actor.roles)) return;
    if (bank.ownerId === actor.userId) return;
    throw new ForbiddenError('您沒有權限修改此題庫，僅擁有者或管理員可操作。');
  }

  private async resolveSubjectId(tx: PrismaLikeClient, subjectName: string): Promise<string> {
    if (!tx.subject || !tx.certification) {
      throw new BadRequestError('PostgreSQL 尚未就緒 Subject/Certification 模型。');
    }
    const existing = await tx.subject.findFirst({
      where: { title: subjectName },
      select: { id: true },
    });
    if (existing) return existing.id;

    const anySubject = await tx.subject.findFirst({ select: { id: true } });
    if (anySubject) return anySubject.id;

    let cert = await tx.certification.findFirst({ select: { id: true } });
    if (!cert) {
      cert = await tx.certification.create({
        data: {
          code: 'GENERIC-DEFAULT',
          title: '通用智慧題庫科目',
        },
        select: { id: true },
      });
    }
    const created = await tx.subject.create({
      data: {
        certificationId: cert.id,
        code: `GEN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        title: subjectName.slice(0, 80) || '一般學科',
        examType: 'THEORY',
      },
      select: { id: true },
    });
    return created.id;
  }

  async listBanks(
    actor: ActorContext,
    filters?: { subject?: string; visibility?: BankVisibility; search?: string }
  ): Promise<Array<QuestionBankRecord & { questionCount: number; pendingCandidateCount: number }>> {
    const model = this.assertBankModelReady();
    const enrolled = this.db.classEnrollment
      ? (await this.db.classEnrollment.findMany({ where: { studentId: actor.userId, status: 'JOINED' }, select: { classId: true } })).map((e) => e.classId)
      : actor.classroomIds ?? [];

    const rows = await model.findMany({
      include: {
        _count: { select: { items: true, candidates: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return rows
      .map((r: any) => ({
        row: r,
        bank: mapDbBankToRecord(r),
      }))
      .filter(({ bank }) => {
        try {
          this.assertCanRead(bank, actor, enrolled);
        } catch {
          return false;
        }
        if (filters?.subject && bank.subject !== filters.subject) return false;
        if (filters?.visibility && bank.visibility !== filters.visibility) return false;
        if (filters?.search) {
          const q = filters.search.toLowerCase();
          if (!bank.title.toLowerCase().includes(q) && !bank.description.toLowerCase().includes(q)) {
            return false;
          }
        }
        return true;
      })
      .map(({ row, bank }) => ({
        ...bank,
        questionCount: row._count?.items ?? 0,
        pendingCandidateCount: row._count?.candidates ?? 0,
      }));
  }

  async createBank(
    actor: ActorContext,
    input: {
      title: string;
      description?: string;
      subject: string;
      visibility?: BankVisibility;
      classroomId?: string | null;
      tags?: string[];
    }
  ): Promise<QuestionBankRecord> {
    const model = this.assertBankModelReady();
    const visibility: BankVisibility = input.visibility || 'private';

    if (visibility === 'classroom' && !input.classroomId) {
      throw new BadRequestError('班級題庫必須指定 classroomId。');
    }
    if (
      visibility === 'public' &&
      !actor.roles.some((r) => ['TEACHER', 'ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'].includes(r))
    ) {
      throw new ForbiddenError('僅教師或管理員可直接建立公開共享題庫。');
    }

    const created = await model.create({
      data: {
        id: crypto.randomUUID(),
        title: input.title.trim(),
        description: (input.description || '').trim(),
        subject: input.subject.trim(),
        visibility,
        classroomId: visibility === 'classroom' ? input.classroomId : null,
        ownerId: actor.userId,
        tagsJson: input.tags || [],
      },
    });
    return mapDbBankToRecord(created);
  }

  async getBankById(actor: ActorContext, bankId: string): Promise<QuestionBankRecord> {
    const model = this.assertBankModelReady();
    const row = await model.findUnique({ where: { id: bankId } });
    if (!row) {
      throw new NotFoundError('找不到指定的題庫。');
    }
    const bank = mapDbBankToRecord(row);
    const enrolled = this.db.classEnrollment
      ? (await this.db.classEnrollment.findMany({ where: { studentId: actor.userId, status: 'JOINED' }, select: { classId: true } })).map((e) => e.classId)
      : actor.classroomIds ?? [];
    this.assertCanRead(bank, actor, enrolled);
    return bank;
  }

  async getBankDetail(
    actor: ActorContext,
    bankId: string,
    filters?: { category?: string; tag?: string; search?: string }
  ): Promise<{
    bank: QuestionBankRecord;
    questions: BankQuestionRecord[];
    pendingCandidates: CandidateQuestionRecord[];
    isEmpty: boolean;
  }> {
    const bank = await this.getBankById(actor, bankId);
    const items = this.db.questionBankItem
      ? await this.db.questionBankItem.findMany({
          where: { bankId },
          include: { question: { include: { options: { orderBy: { displayOrder: 'asc' } } } } },
          orderBy: { displayOrder: 'asc' },
        })
      : [];

    let questions: BankQuestionRecord[] = items.map((it: any) => mapDbQuestionToRecord(bankId, it.question));
    if (filters?.category) questions = questions.filter((q) => q.category === filters.category);
    if (filters?.search) {
      const s = filters.search.toLowerCase();
      questions = questions.filter((q) => q.content.toLowerCase().includes(s));
    }

    const candidatesRows = this.db.questionBankCandidate?.findMany
      ? await this.db.questionBankCandidate.findMany({
          where: { bankId, status: 'PENDING_REVIEW' },
          orderBy: { createdAt: 'desc' },
        })
      : [];
    const pendingCandidates = candidatesRows.map(mapDbCandidateToRecord);

    return {
      bank,
      questions,
      pendingCandidates,
      isEmpty: questions.length === 0 && pendingCandidates.length === 0,
    };
  }

  async updateBank(
    actor: ActorContext,
    bankId: string,
    patch: Partial<Pick<QuestionBankRecord, 'title' | 'description' | 'subject' | 'visibility' | 'tags'>>
  ): Promise<QuestionBankRecord> {
    const bank = await this.getBankById(actor, bankId);
    this.assertCanWrite(bank, actor);

    if (
      patch.visibility === 'public' &&
      !actor.roles.some((r) => ['TEACHER', 'ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'].includes(r))
    ) {
      throw new ForbiddenError('僅教師或管理員可將題庫發布為公開共享題庫。');
    }

    const model = this.assertBankModelReady();
    const updated = await model.update({
      where: { id: bankId },
      data: {
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
        ...(patch.subject !== undefined ? { subject: patch.subject.trim() } : {}),
        ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
        ...(patch.tags !== undefined ? { tagsJson: patch.tags } : {}),
      },
    });
    return mapDbBankToRecord(updated);
  }

  async deleteBank(actor: ActorContext, bankId: string): Promise<void> {
    const bank = await this.getBankById(actor, bankId);
    this.assertCanWrite(bank, actor);
    const model = this.assertBankModelReady();
    await model.delete({ where: { id: bankId } });
  }

  async addQuestion(
    actor: ActorContext,
    bankId: string,
    input: Parameters<GenericQuestionBankStore['addQuestion']>[2]
  ): Promise<BankQuestionRecord> {
    const bank = await this.getBankById(actor, bankId);
    this.assertCanWrite(bank, actor);

    return this.db.$transaction(async (tx) => {
      if (!tx.question || !tx.questionBankItem) {
        throw new BadRequestError('PostgreSQL 尚未就緒 Question/QuestionBankItem 模型。');
      }
      const subjectId = await this.resolveSubjectId(tx, bank.subject);
      const questionId = crypto.randomUUID();

      const created = await tx.question.create({
        data: {
          id: questionId,
          subjectId,
          questionText: input.content.trim(),
          questionType: input.questionType,
          difficulty: (input.difficulty || 'medium').toUpperCase(),
          correctAnswer: input.correctAnswer.trim(),
          explanation: (input.explanation || '').trim(),
          sourceName: input.sourceMaterial?.trim() || 'USER_BANK',
          sourceVersion: 'user-bank-v1',
          sourceOrigin: 'PLATFORM_SUPPLEMENT',
          reviewStatus: 'APPROVED',
          categoryTag: (input.category || '未分類').trim(),
        },
      });

      if (input.options && input.options.length > 0 && tx.questionOption) {
        await tx.questionOption.createMany({
          data: input.options.map((opt, idx) => ({
            id: crypto.randomUUID(),
            questionId,
            key: opt.key,
            text: opt.text,
            displayOrder: idx,
          })),
        });
      }

      await tx.questionBankItem.create({
        data: {
          id: crypto.randomUUID(),
          bankId,
          questionId,
          displayOrder: 0,
        },
      });

      return mapDbQuestionToRecord(bankId, { ...created, options: input.options || [] });
    });
  }

  async updateQuestion(
    actor: ActorContext,
    bankId: string,
    questionId: string,
    patch: Parameters<GenericQuestionBankStore['updateQuestion']>[3]
  ): Promise<BankQuestionRecord> {
    const bank = await this.getBankById(actor, bankId);
    this.assertCanWrite(bank, actor);

    return this.db.$transaction(async (tx) => {
      if (!tx.questionBankItem || !tx.question) {
        throw new BadRequestError('PostgreSQL 尚未就緒 QuestionBankItem 模型。');
      }
      const link = await tx.questionBankItem.findFirst({
        where: { bankId, questionId },
      });
      if (!link) throw new NotFoundError('找不到指定的題目。');

      const updated = await tx.question.update({
        where: { id: questionId },
        data: {
          ...(patch.content !== undefined ? { questionText: patch.content.trim() } : {}),
          ...(patch.questionType !== undefined ? { questionType: patch.questionType } : {}),
          ...(patch.difficulty !== undefined ? { difficulty: patch.difficulty.toUpperCase() } : {}),
          ...(patch.correctAnswer !== undefined ? { correctAnswer: patch.correctAnswer.trim() } : {}),
          ...(patch.explanation !== undefined ? { explanation: patch.explanation.trim() } : {}),
          ...(patch.category !== undefined ? { categoryTag: patch.category.trim() } : {}),
        },
        include: { options: { orderBy: { displayOrder: 'asc' } } },
      });

      if (patch.options && tx.questionOption?.deleteMany) {
        await tx.questionOption.deleteMany({ where: { questionId } });
        if (patch.options.length > 0) {
          await tx.questionOption.createMany({
            data: patch.options.map((opt, idx) => ({
              id: crypto.randomUUID(),
              questionId,
              key: opt.key,
              text: opt.text,
              displayOrder: idx,
            })),
          });
        }
      }

      return mapDbQuestionToRecord(bankId, {
        ...updated,
        options: patch.options ?? updated.options ?? [],
      });
    });
  }

  async deleteQuestion(actor: ActorContext, bankId: string, questionId: string): Promise<void> {
    const bank = await this.getBankById(actor, bankId);
    this.assertCanWrite(bank, actor);

    await this.db.$transaction(async (tx) => {
      if (!tx.questionBankItem || !tx.question) {
        throw new BadRequestError('PostgreSQL 尚未就緒 QuestionBankItem 模型。');
      }
      const link = await tx.questionBankItem.findFirst({ where: { bankId, questionId } });
      if (!link) throw new NotFoundError('找不到指定的題目。');
      await tx.questionBankItem.delete({ where: { id: link.id } });
      await tx.question.delete({ where: { id: questionId } });
    });
  }

  async batchImportQuestions(
    actor: ActorContext,
    bankId: string,
    items: Parameters<GenericQuestionBankStore['batchImportQuestions']>[2]
  ): Promise<ReturnType<GenericQuestionBankStore['batchImportQuestions']>> {
    let imported = 0;
    const errors: Array<{ index: number; message: string }> = [];
    for (let i = 0; i < items.length; i++) {
      try {
        await this.addQuestion(actor, bankId, items[i]);
        imported += 1;
      } catch (err) {
        errors.push({ index: i, message: err instanceof Error ? err.message : '匯入失敗' });
      }
    }
    return {
      imported,
      skippedDuplicates: 0,
      errors,
    };
  }

  async exportBank(
    actor: ActorContext,
    bankId: string
  ): Promise<ReturnType<GenericQuestionBankStore['exportBank']>> {
    const detail = await this.getBankDetail(actor, bankId);
    return {
      schemaVersion: '1.0',
      exportedAt: new Date().toISOString(),
      bank: detail.bank,
      questions: detail.questions,
    };
  }

  async generateCandidateQuestions(
    actor: ActorContext,
    bankId: string,
    input: Parameters<GenericQuestionBankStore['generateCandidateQuestions']>[2],
    options?: Parameters<GenericQuestionBankStore['generateCandidateQuestions']>[3]
  ): Promise<Awaited<ReturnType<GenericQuestionBankStore['generateCandidateQuestions']>>> {
    const bank = await this.getBankById(actor, bankId);
    this.assertCanWrite(bank, actor);

    const text = input.materialText.trim();
    if (text.length < 10) {
      throw new BadRequestError('教材內容過短（至少需 10 字）才能產生候選題目。');
    }

    const materialInput = {
      sourceMaterial: input.materialName,
      sourcePage: input.sourcePage ?? null,
      text,
    };

    const [summaryEnv, kpEnv, clsEnv, aiResult] = await Promise.all([
      summarizeMaterial(materialInput, options),
      extractKnowledgePoints(materialInput, options),
      classifyMaterial(materialInput),
      generateWithAiAdapter(
        {
          systemPrompt: '你是通用 AI 建題助理，請依據提供之教材產生待人工審核之候選題目。',
          userPrompt: `教材名稱：${input.materialName}\n內容摘要：${text.slice(0, 1200)}`,
          contextSources: [{ id: bankId, title: input.materialName, snippet: text.slice(0, 200) }],
        },
        options
      ),
    ]);

    const resolvedCategory = (input.category || clsEnv.data.category || '教材解析').trim();
    const cleanedText = text.replace(/\[第\s*\d+\s*頁\]\s*/g, '').trim();
    const firstSentence =
      kpEnv.data.points[0] ||
      cleanedText
        .split(/[。！？\n]/)
        .map((s) => s.trim())
        .find((s) => s.length >= 6) ||
      cleanedText.slice(0, 40);

    const detail = await this.getBankDetail(actor, bankId);
    const existingQuestionTexts = detail.questions.map((q) => q.content);
    const desiredCount = Math.min(Math.max(input.count ?? 1, 1), 5);
    const providerCategory: AiProviderCategory = aiResult.usedFallback ? 'LOCAL_RAG_FALLBACK' : 'REAL_AI_PROVIDER';

    const createdCandidates: CandidateQuestionRecord[] = [];
    for (let i = 0; i < desiredCount; i += 1) {
      const candidateContent = `【AI 候選題 #${i + 1}｜待審核】依據教材「${input.materialName}」，關於「${firstSentence.slice(0, 32)}」的敘述，請說明其核心重點。`;
      const cleanQuestionText = candidateContent.replace(/^【AI 候選題 #\d+｜待審核】/, '');
      const dupCheck = detectDuplicateQuestions(cleanQuestionText, existingQuestionTexts);
      const sourceValidation = validateAnswerWithSource({
        ...materialInput,
        proposedAnswer: firstSentence.slice(0, 120),
      });

      const qualityWarnings: string[] = [];
      if (aiResult.usedFallback) {
        qualityWarnings.push('使用離線回退引擎產生，須人工核對題意與答案。');
      }
      if (dupCheck.isDuplicate) {
        qualityWarnings.push('與題庫既有題目高度重複。');
      }
      if (sourceValidation.uncertain) {
        qualityWarnings.push(sourceValidation.data.reason);
      }

      if (this.db.questionBankCandidate?.create) {
        const saved = await this.db.questionBankCandidate.create({
          data: {
            id: crypto.randomUUID(),
            bankId,
            content: candidateContent,
            questionType: 'SHORT_ANSWER',
            optionsJson: [],
            correctAnswer: firstSentence.slice(0, 120),
            explanation: aiResult.text,
            category: resolvedCategory,
            difficulty: 'medium',
            sourceMaterial: input.materialName.trim(),
            sourcePage: summaryEnv.sourcePage ?? null,
            sourceSegment: summaryEnv.sourceSegment,
            confidence: sourceValidation.confidence,
            status: 'PENDING_REVIEW',
            providerCategory,
            createdBy: actor.userId,
          },
        });
        createdCandidates.push({
          ...mapDbCandidateToRecord(saved),
          tags: Array.from(new Set(['AI生成', '待審核', ...clsEnv.data.tags])),
          generatedByProvider: aiResult.provider,
          usedFallback: aiResult.usedFallback,
          qualityReport: {
            isQuestionComplete: candidateContent.length >= 8 && firstSentence.length > 0,
            hasSourceCitation: input.materialName.trim().length > 0 && sourceValidation.data.hasSourceSupport,
            hasDuplicateOptions: false,
            isDuplicateInBank: dupCheck.isDuplicate,
            needsManualVerification: aiResult.usedFallback || dupCheck.isDuplicate || sourceValidation.uncertain,
            warnings: qualityWarnings,
          },
        });
      }
    }

    return {
      candidates: createdCandidates,
      provider: aiResult.provider,
      providerCategory,
      usedFallback: aiResult.usedFallback,
      analysis: {
        summary: summaryEnv.data.summary,
        knowledgePoints: kpEnv.data.points,
        classifiedCategory: resolvedCategory,
        sourcePage: summaryEnv.sourcePage ?? null,
        confidence: summaryEnv.confidence,
      },
    };
  }

  async uploadAndParseMaterial(
    actor: ActorContext,
    bankId: string,
    input: Parameters<GenericQuestionBankStore['uploadAndParseMaterial']>[2],
    options?: Parameters<GenericQuestionBankStore['uploadAndParseMaterial']>[3]
  ): Promise<Awaited<ReturnType<GenericQuestionBankStore['uploadAndParseMaterial']>>> {
    const bank = await this.getBankById(actor, bankId);
    this.assertCanWrite(bank, actor);

    const rawBase64 = (input.contentBase64 || '').trim();
    const buf = rawBase64
      ? Buffer.from(rawBase64, 'base64')
      : Buffer.from(input.textContent || '', 'utf8');

    if (buf.length > 10 * 1024 * 1024) {
      throw new BadRequestError('單檔上傳大小不得超過 10 MB。');
    }

    const parsed = parseMaterialBuffer(buf, input.fileName, { pdfMeta: input.pdfMeta });
    if (parsed.parseStatus === 'REJECTED_UNSAFE') {
      throw new BadRequestError(parsed.errorReason || '檔案未通過安全檢查，已拒絕匯入。');
    }

    let candidates: CandidateQuestionRecord[] = [];
    let provider = 'NONE';
    let usedFallback = false;

    if (parsed.parseStatus === 'PARSED' && parsed.extractedText.trim().length >= 10) {
      const generated = await this.generateCandidateQuestions(
        actor,
        bankId,
        {
          materialName: parsed.fileName,
          materialText: parsed.extractedText,
          category: input.category,
          count: input.count ?? 1,
        },
        options
      );
      candidates = generated.candidates;
      provider = generated.provider;
      usedFallback = generated.usedFallback;
    }

    return {
      detectedFormat: parsed.detectedFormat as DetectedFormat,
      parseStatus: parsed.parseStatus as MaterialParseStatus,
      needsOcr: parsed.needsOcr,
      pageCount: parsed.pageCount ?? null,
      extensionMismatch: parsed.extensionMismatch,
      warnings: parsed.warnings,
      errorReason: parsed.errorReason,
      tables: parsed.tables,
      candidates,
      provider,
      usedFallback,
    };
  }

  async approveCandidate(actor: ActorContext, bankId: string, candidateId: string): Promise<BankQuestionRecord> {
    const bank = await this.getBankById(actor, bankId);
    this.assertCanWrite(bank, actor);

    return this.db.$transaction(async (tx) => {
      if (!tx.questionBankCandidate || !tx.question || !tx.questionOption || !tx.questionBankItem) {
        throw new BadRequestError('交易所需之 Prisma 模型尚未就緒。');
      }
      const candidateRow = await tx.questionBankCandidate.findUnique({ where: { id: candidateId } });
      if (!candidateRow || candidateRow.bankId !== bankId) {
        throw new NotFoundError('找不到指定的待審核候選題目。');
      }
      if (candidateRow.status !== 'PENDING_REVIEW') {
        throw new ConflictError('此候選題目已完成審核，請勿重複送出。');
      }

      const subjectId = await this.resolveSubjectId(tx, bank.subject);
      const questionId = crypto.randomUUID();
      const options: BankQuestionOption[] = Array.isArray(candidateRow.optionsJson)
        ? candidateRow.optionsJson
        : Array.isArray(candidateRow.options)
          ? candidateRow.options
          : [];

      const created = await tx.question.create({
        data: {
          id: questionId,
          subjectId,
          questionText: String(candidateRow.content).replace(/^【AI 候選題 #\d+｜待審核】/, ''),
          questionType: candidateRow.questionType,
          difficulty: String(candidateRow.difficulty || 'medium').toUpperCase(),
          correctAnswer: candidateRow.correctAnswer,
          explanation: candidateRow.explanation || '',
          sourceName: candidateRow.sourceMaterial,
          sourceVersion: 'user-material-v1',
          sourceOrigin: 'PLATFORM_SUPPLEMENT',
          reviewStatus: 'APPROVED',
          categoryTag: candidateRow.category || '未分類',
        },
      });

      if (options.length > 0) {
        await tx.questionOption.createMany({
          data: options.map((opt, idx) => ({
            id: crypto.randomUUID(),
            questionId,
            key: opt.key,
            text: opt.text,
            displayOrder: idx,
          })),
        });
      }

      await tx.questionBankItem.create({
        data: {
          id: crypto.randomUUID(),
          bankId,
          questionId,
          displayOrder: 0,
        },
      });

      await tx.questionBankCandidate.update({
        where: { id: candidateId },
        data: {
          status: 'APPROVED',
          reviewedBy: actor.userId,
          reviewedAt: new Date(),
        },
      });

      return mapDbQuestionToRecord(bankId, { ...created, options });
    });
  }

  async rejectCandidate(actor: ActorContext, bankId: string, candidateId: string): Promise<void> {
    const bank = await this.getBankById(actor, bankId);
    this.assertCanWrite(bank, actor);

    if (!this.db.questionBankCandidate) {
      throw new BadRequestError('PostgreSQL 尚未就緒 QuestionBankCandidate 模型。');
    }
    const candidateRow = await this.db.questionBankCandidate.findUnique({ where: { id: candidateId } });
    if (!candidateRow || candidateRow.bankId !== bankId) {
      throw new NotFoundError('找不到指定的待審核候選題目。');
    }
    await this.db.questionBankCandidate.update({
      where: { id: candidateId },
      data: {
        status: 'REJECTED',
        reviewedBy: actor.userId,
        reviewedAt: new Date(),
      },
    });
  }

  async approveCandidateWithTransaction(
    actor: ActorContext,
    bankId: string,
    candidateId: string,
    subjectId: string
  ): Promise<{ questionId: string; status: 'APPROVED' }> {
    const bank = await this.getBankById(actor, bankId);
    this.assertCanWrite(bank, actor);

    return this.db.$transaction(async (tx) => {
      if (!tx.questionBankCandidate || !tx.question || !tx.questionOption) {
        throw new BadRequestError('交易所需之 Prisma 模型尚未就緒。');
      }

      const candidate: any = await tx.questionBankCandidate.findUnique({
        where: { id: candidateId },
      });
      if (!candidate || candidate.bankId !== bankId) {
        throw new NotFoundError('找不到指定的待審核候選題目。');
      }
      if (candidate.status !== 'PENDING_REVIEW') {
        throw new ConflictError('此候選題目已完成審核，請勿重複送出。');
      }

      const questionId = crypto.randomUUID();
      await tx.question.create({
        data: {
          id: questionId,
          subjectId,
          questionText: String(candidate.content).replace(/^【AI 候選題 #\d+｜待審核】/, ''),
          questionType: candidate.questionType,
          difficulty: String(candidate.difficulty || 'medium').toUpperCase(),
          correctAnswer: candidate.correctAnswer,
          explanation: candidate.explanation,
          sourceName: candidate.sourceMaterial,
          sourceVersion: 'user-material-v1',
          sourceOrigin: 'PLATFORM_SUPPLEMENT',
          reviewStatus: 'APPROVED',
          categoryTag: candidate.category,
        },
      });

      const options: BankQuestionOption[] = Array.isArray(candidate.options)
        ? candidate.options
        : Array.isArray(candidate.optionsJson)
          ? candidate.optionsJson
          : [];

      if (options.length > 0) {
        await tx.questionOption.createMany({
          data: options.map((opt, idx) => ({
            id: crypto.randomUUID(),
            questionId,
            key: opt.key,
            text: opt.text,
            displayOrder: idx,
          })),
        });
      }

      await tx.questionBankCandidate.update({
        where: { id: candidateId },
        data: {
          status: 'APPROVED',
          reviewedBy: actor.userId,
          reviewedAt: new Date().toISOString(),
        },
      });

      return { questionId, status: 'APPROVED' as const };
    });
  }
}

export const postgresQuestionBankRepository = new PostgresQuestionBankRepository();

export type { BankQuestionRecord };
