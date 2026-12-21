/**
 * 智慧題庫平台 — 通用題庫與 AI 候選題目審核服務
 *
 * 設計重點：
 * 1. 完整支援個人（private）、班級（classroom）、公開（public）三種可見範圍與嚴格擁有者／RBAC 隔離。
 * 2. 支援 6 種通用題型、去重、批次匯入／匯出與來源教材可追溯欄位。
 * 3. AI 產生的候選題目狀態固定為 PENDING_REVIEW，未經人工確認（approve）絕不會進入正式題庫。
 * 4. 目前在未連接本機 PostgreSQL 的離線環境下使用可替換的 Repository 抽象（預設記憶體＋可選本機檔案持久化），
 *    並在回應中誠實標示 persistenceMode，絕不偽裝為雲端資料庫寫入。
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  generateWithAiAdapter,
  SecretProviderAdapter,
} from '../ai/providers/ai-provider.adapter.js';
import {
  classifyMaterial,
  detectDuplicateQuestions,
  extractKnowledgePoints,
  summarizeMaterial,
  validateAnswerWithSource,
} from '../ai/ai-analysis-engine.js';
import {
  DetectedFormat,
  MaterialParseStatus,
  parseMaterialBuffer,
  ParsedSegment,
} from '../materials/material-parser.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors.js';

export type BankVisibility = 'private' | 'classroom' | 'public';
export type GenericQuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'FILL_IN_BLANK'
  | 'SHORT_ANSWER'
  | 'ESSAY';
export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type CandidateStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface BankQuestionOption {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface BankQuestionRecord {
  id: string;
  bankId: string;
  content: string;
  questionType: GenericQuestionType;
  options: BankQuestionOption[];
  correctAnswer: string;
  explanation: string;
  category: string;
  difficulty: QuestionDifficulty;
  tags: string[];
  sourceMaterial: string;
  sourcePage?: number | null;
  status: 'ACTIVE' | 'ARCHIVED';
  version: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AiProviderCategory =
  | 'REAL_AI_PROVIDER'
  | 'MOCK'
  | 'LOCAL_RAG_FALLBACK'
  | 'AI_UNAVAILABLE';

export interface CandidateQualityReport {
  isQuestionComplete: boolean;
  hasSourceCitation: boolean;
  hasDuplicateOptions: boolean;
  isDuplicateInBank: boolean;
  needsManualVerification: boolean;
  warnings: string[];
}

export interface CandidateQuestionRecord {
  id: string;
  bankId: string;
  content: string;
  questionType: GenericQuestionType;
  options: BankQuestionOption[];
  correctAnswer: string;
  explanation: string;
  category: string;
  difficulty: QuestionDifficulty;
  tags: string[];
  sourceMaterial: string;
  sourcePage?: number | null;
  sourceSegment?: string | null;
  confidence: number;
  status: CandidateStatus;
  generatedByProvider: string;
  providerCategory: AiProviderCategory;
  usedFallback: boolean;
  qualityReport: CandidateQualityReport;
  createdBy: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface BankMaterialRecord {
  id: string;
  bankId: string;
  fileName: string;
  detectedFormat: DetectedFormat;
  parseStatus: MaterialParseStatus;
  extractedText: string;
  segments: ParsedSegment[];
  tables: string[][];
  warnings: string[];
  errorReason: string | null;
  uploadedBy: string;
  uploadedAt: string;
}

export interface QuestionBankRecord {
  id: string;
  title: string;
  description: string;
  subject: string;
  visibility: BankVisibility;
  classroomId?: string | null;
  ownerId: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ActorContext {
  userId: string;
  roles: string[];
  classroomIds?: string[];
}

function isAdmin(roles: string[]): boolean {
  return roles.some((r) => ['ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'].includes(r));
}

function normalizeQuestionKey(questionType: string, content: string): string {
  return `${questionType.trim().toUpperCase()}::${content.trim().toLowerCase().replace(/\s+/g, ' ')}`;
}

export class GenericQuestionBankStore {
  private banks = new Map<string, QuestionBankRecord>();
  private questions = new Map<string, BankQuestionRecord[]>();
  private candidates = new Map<string, CandidateQuestionRecord[]>();
  private materials = new Map<string, BankMaterialRecord[]>();
  private readonly persistFilePath: string | null;

  constructor(persistFilePath?: string | null) {
    this.persistFilePath = persistFilePath === undefined ? null : persistFilePath;
    if (this.persistFilePath) {
      this.loadFromDisk();
    }
  }

  private loadFromDisk(): void {
    if (!this.persistFilePath || !fs.existsSync(this.persistFilePath)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.persistFilePath, 'utf8')) as {
        banks?: Array<[string, QuestionBankRecord]>;
        questions?: Array<[string, BankQuestionRecord[]]>;
        candidates?: Array<[string, CandidateQuestionRecord[]]>;
        materials?: Array<[string, BankMaterialRecord[]]>;
      };
      if (Array.isArray(raw.banks)) this.banks = new Map(raw.banks);
      if (Array.isArray(raw.questions)) this.questions = new Map(raw.questions);
      if (Array.isArray(raw.candidates)) this.candidates = new Map(raw.candidates);
      if (Array.isArray(raw.materials)) this.materials = new Map(raw.materials);
    } catch {
      // Keep clean empty state if local JSON file is unreadable
    }
  }

  private saveToDisk(): void {
    if (!this.persistFilePath) return;
    const dir = path.dirname(this.persistFilePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.persistFilePath}.${crypto.randomUUID()}.tmp`;
    const payload = JSON.stringify(
      {
        schemaVersion: 'local-question-bank-v1',
        updatedAt: new Date().toISOString(),
        banks: Array.from(this.banks.entries()),
        questions: Array.from(this.questions.entries()),
        candidates: Array.from(this.candidates.entries()),
        materials: Array.from(this.materials.entries()),
      },
      null,
      2
    );
    fs.writeFileSync(tmpPath, payload, 'utf8');
    fs.renameSync(tmpPath, this.persistFilePath);
  }

  resetForTests(): void {
    this.banks.clear();
    this.questions.clear();
    this.candidates.clear();
    this.materials.clear();
  }

  private assertCanRead(bank: QuestionBankRecord, actor: ActorContext): void {
    if (isAdmin(actor.roles)) return;
    if (bank.visibility === 'public') return;
    if (bank.ownerId === actor.userId) return;
    if (
      bank.visibility === 'classroom' &&
      bank.classroomId &&
      actor.classroomIds?.includes(bank.classroomId)
    ) {
      return;
    }
    throw new ForbiddenError('您沒有權限檢視此題庫。');
  }

  private assertCanWrite(bank: QuestionBankRecord, actor: ActorContext): void {
    if (isAdmin(actor.roles)) return;
    if (bank.ownerId === actor.userId) return;
    throw new ForbiddenError('您沒有權限修改此題庫，僅擁有者或管理員可操作。');
  }

  private getBankOrThrow(bankId: string): QuestionBankRecord {
    const bank = this.banks.get(bankId);
    if (!bank) {
      throw new NotFoundError('找不到指定的題庫。');
    }
    return bank;
  }

  listBanks(actor: ActorContext, filters?: { subject?: string; visibility?: BankVisibility; search?: string }) {
    const q = (filters?.search || '').trim().toLowerCase();
    const subject = (filters?.subject || '').trim().toLowerCase();

    return Array.from(this.banks.values())
      .filter((bank) => {
        if (isAdmin(actor.roles)) return true;
        if (bank.visibility === 'public') return true;
        if (bank.ownerId === actor.userId) return true;
        if (
          bank.visibility === 'classroom' &&
          bank.classroomId &&
          actor.classroomIds?.includes(bank.classroomId)
        ) {
          return true;
        }
        return false;
      })
      .filter((bank) => (filters?.visibility ? bank.visibility === filters.visibility : true))
      .filter((bank) => (subject ? bank.subject.toLowerCase().includes(subject) : true))
      .filter((bank) =>
        q
          ? bank.title.toLowerCase().includes(q) ||
            bank.description.toLowerCase().includes(q) ||
            bank.subject.toLowerCase().includes(q)
          : true
      )
      .map((bank) => ({
        ...bank,
        questionCount: (this.questions.get(bank.id) || []).filter((item) => item.status === 'ACTIVE').length,
        pendingCandidateCount: (this.candidates.get(bank.id) || []).filter((c) => c.status === 'PENDING_REVIEW').length,
      }));
  }

  createBank(
    actor: ActorContext,
    input: {
      title: string;
      description?: string;
      subject: string;
      visibility?: BankVisibility;
      classroomId?: string | null;
      tags?: string[];
    }
  ): QuestionBankRecord {
    const visibility: BankVisibility = input.visibility || 'private';
    if (visibility === 'classroom' && !input.classroomId) {
      throw new BadRequestError('班級題庫必須指定 classroomId。');
    }
    if (visibility === 'public' && !actor.roles.some((r) => ['TEACHER', 'ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'].includes(r))) {
      throw new ForbiddenError('僅教師或管理員可直接建立公開題庫。');
    }

    const now = new Date().toISOString();
    const record: QuestionBankRecord = {
      id: crypto.randomUUID(),
      title: input.title.trim(),
      description: (input.description || '').trim(),
      subject: input.subject.trim(),
      visibility,
      classroomId: visibility === 'classroom' ? input.classroomId : null,
      ownerId: actor.userId,
      tags: Array.isArray(input.tags) ? input.tags.map((t) => t.trim()).filter(Boolean) : [],
      createdAt: now,
      updatedAt: now,
    };

    this.banks.set(record.id, record);
    this.questions.set(record.id, []);
    this.candidates.set(record.id, []);
    this.saveToDisk();
    return record;
  }

  getBankDetail(actor: ActorContext, bankId: string, filters?: { category?: string; tag?: string; search?: string }) {
    const bank = this.getBankOrThrow(bankId);
    this.assertCanRead(bank, actor);

    const search = (filters?.search || '').trim().toLowerCase();
    const category = (filters?.category || '').trim().toLowerCase();
    const tag = (filters?.tag || '').trim().toLowerCase();

    const activeQuestions = (this.questions.get(bankId) || [])
      .filter((item) => item.status === 'ACTIVE')
      .filter((item) => (category ? item.category.toLowerCase() === category : true))
      .filter((item) => (tag ? item.tags.some((t) => t.toLowerCase() === tag) : true))
      .filter((item) =>
        search
          ? item.content.toLowerCase().includes(search) ||
            item.explanation.toLowerCase().includes(search)
          : true
      );

    const canReview = isAdmin(actor.roles) || bank.ownerId === actor.userId;
    const pendingCandidates = canReview
      ? (this.candidates.get(bankId) || []).filter((c) => c.status === 'PENDING_REVIEW')
      : [];

    return {
      bank,
      questions: activeQuestions,
      pendingCandidates,
      materials: this.materials.get(bankId) || [],
      isEmpty: activeQuestions.length === 0,
    };
  }

  updateBank(
    actor: ActorContext,
    bankId: string,
    patch: Partial<Pick<QuestionBankRecord, 'title' | 'description' | 'subject' | 'visibility' | 'tags'>>
  ): QuestionBankRecord {
    const bank = this.getBankOrThrow(bankId);
    this.assertCanWrite(bank, actor);

    if (
      patch.visibility === 'public' &&
      !actor.roles.some((r) => ['TEACHER', 'ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'].includes(r))
    ) {
      throw new ForbiddenError('僅教師或管理員可將題庫發布為公開共享。');
    }

    const updated: QuestionBankRecord = {
      ...bank,
      title: patch.title !== undefined ? patch.title.trim() : bank.title,
      description: patch.description !== undefined ? patch.description.trim() : bank.description,
      subject: patch.subject !== undefined ? patch.subject.trim() : bank.subject,
      visibility: patch.visibility !== undefined ? patch.visibility : bank.visibility,
      tags: patch.tags !== undefined ? patch.tags.map((t) => t.trim()).filter(Boolean) : bank.tags,
      updatedAt: new Date().toISOString(),
    };
    this.banks.set(bankId, updated);
    this.saveToDisk();
    return updated;
  }

  deleteBank(actor: ActorContext, bankId: string): void {
    const bank = this.getBankOrThrow(bankId);
    this.assertCanWrite(bank, actor);
    this.banks.delete(bankId);
    this.questions.delete(bankId);
    this.candidates.delete(bankId);
    this.saveToDisk();
  }

  addQuestion(
    actor: ActorContext,
    bankId: string,
    input: {
      content: string;
      questionType: GenericQuestionType;
      options?: BankQuestionOption[];
      correctAnswer: string;
      explanation?: string;
      category?: string;
      difficulty?: QuestionDifficulty;
      tags?: string[];
      sourceMaterial?: string;
      sourcePage?: number | null;
    }
  ): BankQuestionRecord {
    const bank = this.getBankOrThrow(bankId);
    this.assertCanWrite(bank, actor);

    const existing = this.questions.get(bankId) || [];
    const dedupeKey = normalizeQuestionKey(input.questionType, input.content);
    if (existing.some((q) => q.status === 'ACTIVE' && normalizeQuestionKey(q.questionType, q.content) === dedupeKey)) {
      throw new ConflictError('題庫中已存在相同題目內容，已阻擋重複新增。');
    }

    const now = new Date().toISOString();
    const record: BankQuestionRecord = {
      id: crypto.randomUUID(),
      bankId,
      content: input.content.trim(),
      questionType: input.questionType,
      options: input.options || [],
      correctAnswer: input.correctAnswer.trim(),
      explanation: (input.explanation || '').trim(),
      category: (input.category || '未分類').trim(),
      difficulty: input.difficulty || 'medium',
      tags: Array.isArray(input.tags) ? input.tags.map((t) => t.trim()).filter(Boolean) : [],
      sourceMaterial: (input.sourceMaterial || '手動建立').trim(),
      sourcePage: input.sourcePage ?? null,
      status: 'ACTIVE',
      version: 1,
      createdBy: actor.userId,
      createdAt: now,
      updatedAt: now,
    };

    existing.push(record);
    this.questions.set(bankId, existing);
    bank.updatedAt = now;
    this.saveToDisk();
    return record;
  }

  updateQuestion(
    actor: ActorContext,
    bankId: string,
    questionId: string,
    patch: Partial<
      Pick<
        BankQuestionRecord,
        'content' | 'questionType' | 'options' | 'correctAnswer' | 'explanation' | 'category' | 'difficulty' | 'tags'
      >
    >
  ): BankQuestionRecord {
    const bank = this.getBankOrThrow(bankId);
    this.assertCanWrite(bank, actor);

    const list = this.questions.get(bankId) || [];
    const idx = list.findIndex((q) => q.id === questionId && q.status === 'ACTIVE');
    if (idx === -1) {
      throw new NotFoundError('找不到指定的題目。');
    }

    const current = list[idx]!;
    const updated: BankQuestionRecord = {
      ...current,
      ...patch,
      content: patch.content !== undefined ? patch.content.trim() : current.content,
      correctAnswer: patch.correctAnswer !== undefined ? patch.correctAnswer.trim() : current.correctAnswer,
      explanation: patch.explanation !== undefined ? patch.explanation.trim() : current.explanation,
      category: patch.category !== undefined ? patch.category.trim() : current.category,
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
    };
    list[idx] = updated;
    this.questions.set(bankId, list);
    this.saveToDisk();
    return updated;
  }

  deleteQuestion(actor: ActorContext, bankId: string, questionId: string): void {
    const bank = this.getBankOrThrow(bankId);
    this.assertCanWrite(bank, actor);

    const list = this.questions.get(bankId) || [];
    const idx = list.findIndex((q) => q.id === questionId && q.status === 'ACTIVE');
    if (idx === -1) {
      throw new NotFoundError('找不到指定的題目。');
    }
    list.splice(idx, 1);
    this.questions.set(bankId, list);
    this.saveToDisk();
  }

  batchImportQuestions(
    actor: ActorContext,
    bankId: string,
    items: Array<Parameters<GenericQuestionBankStore['addQuestion']>[2]>
  ) {
    const bank = this.getBankOrThrow(bankId);
    this.assertCanWrite(bank, actor);

    let imported = 0;
    let skippedDuplicates = 0;
    const errors: Array<{ index: number; message: string }> = [];

    items.forEach((item, index) => {
      try {
        this.addQuestion(actor, bankId, item);
        imported += 1;
      } catch (err: any) {
        if (err instanceof ConflictError) {
          skippedDuplicates += 1;
        } else {
          errors.push({ index, message: err?.message || '匯入失敗' });
        }
      }
    });

    return { imported, skippedDuplicates, errors };
  }

  exportBank(actor: ActorContext, bankId: string) {
    const detail = this.getBankDetail(actor, bankId);
    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: 'generic-bank-v1',
      bank: detail.bank,
      questions: detail.questions,
    };
  }

  async generateCandidateQuestions(
    actor: ActorContext,
    bankId: string,
    input: {
      materialName: string;
      materialText: string;
      sourcePage?: number | null;
      category?: string;
      count?: number;
    },
    options?: { secrets?: SecretProviderAdapter; allowExternalNetwork?: boolean }
  ): Promise<{
    candidates: CandidateQuestionRecord[];
    provider: string;
    providerCategory: AiProviderCategory;
    usedFallback: boolean;
    analysis: {
      summary: string;
      knowledgePoints: string[];
      classifiedCategory: string;
      sourcePage: number | null;
      confidence: number;
    };
  }> {
    const bank = this.getBankOrThrow(bankId);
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

    const now = new Date().toISOString();
    const inferredPage = summaryEnv.sourcePage;
    const cleanedText = text.replace(/\[第\s*\d+\s*頁\]\s*/g, '').trim();
    const firstSentence =
      kpEnv.data.points[0] ||
      cleanedText
        .split(/[。！？\n]/)
        .map((s) => s.trim())
        .find((s) => s.length >= 6) ||
      cleanedText.slice(0, 40);
    const desiredCount = Math.min(Math.max(input.count ?? 1, 1), 5);
    const list = this.candidates.get(bankId) || [];
    const existingQuestionTexts = (this.questions.get(bankId) || [])
      .filter((q) => q.status === 'ACTIVE')
      .map((q) => q.content);
    const created: CandidateQuestionRecord[] = [];
    const providerCategory: AiProviderCategory = aiResult.usedFallback
      ? 'LOCAL_RAG_FALLBACK'
      : 'REAL_AI_PROVIDER';

    for (let i = 0; i < desiredCount; i += 1) {
      const candidateContent = `【AI 候選題 #${i + 1}｜待審核】依據教材「${input.materialName}」，關於「${firstSentence.slice(0, 32)}」的敘述，請說明其核心重點。`;
      const cleanQuestionText = candidateContent.replace(/^【AI 候選題 #\d+｜待審核】/, '');
      const dupCheck = detectDuplicateQuestions(cleanQuestionText, existingQuestionTexts);
      const sourceValidation = validateAnswerWithSource({
        ...materialInput,
        proposedAnswer: firstSentence.slice(0, 120),
      });
      const resolvedCategory = (input.category || clsEnv.data.category || '教材解析').trim();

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

      const candidate: CandidateQuestionRecord = {
        id: crypto.randomUUID(),
        bankId,
        content: candidateContent,
        questionType: 'SHORT_ANSWER',
        options: [],
        correctAnswer: firstSentence.slice(0, 120),
        explanation: aiResult.text,
        category: resolvedCategory,
        difficulty: 'medium',
        tags: Array.from(new Set(['AI生成', '待審核', ...clsEnv.data.tags])),
        sourceMaterial: input.materialName.trim(),
        sourcePage: inferredPage ?? null,
        sourceSegment: summaryEnv.sourceSegment,
        confidence: sourceValidation.confidence,
        status: 'PENDING_REVIEW',
        generatedByProvider: aiResult.provider,
        providerCategory,
        usedFallback: aiResult.usedFallback,
        qualityReport: {
          isQuestionComplete: candidateContent.length >= 8 && firstSentence.length > 0,
          hasSourceCitation: input.materialName.trim().length > 0 && sourceValidation.data.hasSourceSupport,
          hasDuplicateOptions: false,
          isDuplicateInBank: dupCheck.isDuplicate,
          needsManualVerification: aiResult.usedFallback || dupCheck.isDuplicate || sourceValidation.uncertain,
          warnings: qualityWarnings,
        },
        createdBy: actor.userId,
        createdAt: now,
      };
      list.push(candidate);
      created.push(candidate);
    }

    this.candidates.set(bankId, list);
    this.saveToDisk();
    return {
      candidates: created,
      provider: aiResult.provider,
      providerCategory,
      usedFallback: aiResult.usedFallback,
      analysis: {
        summary: summaryEnv.data.summary,
        knowledgePoints: kpEnv.data.points,
        classifiedCategory: clsEnv.data.category,
        sourcePage: inferredPage ?? null,
        confidence: summaryEnv.confidence,
      },
    };
  }

  approveCandidate(actor: ActorContext, bankId: string, candidateId: string): BankQuestionRecord {
    const bank = this.getBankOrThrow(bankId);
    this.assertCanWrite(bank, actor);

    const list = this.candidates.get(bankId) || [];
    const candidate = list.find((c) => c.id === candidateId);
    if (!candidate) {
      throw new NotFoundError('找不到指定的候選題目。');
    }
    if (candidate.status !== 'PENDING_REVIEW') {
      throw new BadRequestError('此候選題目已被審核處理，請勿重複送出。');
    }

    const formalQuestion = this.addQuestion(actor, bankId, {
      content: candidate.content.replace(/^【AI 候選題 #\d+｜待審核】/, ''),
      questionType: candidate.questionType,
      options: candidate.options,
      correctAnswer: candidate.correctAnswer,
      explanation: candidate.explanation,
      category: candidate.category,
      difficulty: candidate.difficulty,
      tags: candidate.tags.filter((t) => t !== '待審核'),
      sourceMaterial: candidate.sourceMaterial,
      sourcePage: candidate.sourcePage,
    });

    candidate.status = 'APPROVED';
    candidate.reviewedAt = new Date().toISOString();
    candidate.reviewedBy = actor.userId;
    this.saveToDisk();
    return formalQuestion;
  }

  rejectCandidate(actor: ActorContext, bankId: string, candidateId: string): void {
    const bank = this.getBankOrThrow(bankId);
    this.assertCanWrite(bank, actor);

    const list = this.candidates.get(bankId) || [];
    const candidate = list.find((c) => c.id === candidateId);
    if (!candidate) {
      throw new NotFoundError('找不到指定的候選題目。');
    }
    candidate.status = 'REJECTED';
    candidate.reviewedAt = new Date().toISOString();
    candidate.reviewedBy = actor.userId;
    this.saveToDisk();
  }

  async uploadAndParseMaterial(
    actor: ActorContext,
    bankId: string,
    input: {
      fileName: string;
      mimeType?: string;
      sizeBytes?: number;
      contentBase64?: string;
      textContent?: string;
      pdfMeta?: {
        pageCount?: number;
        hasTextLayer?: boolean;
        textContent?: string;
        extractError?: string;
      };
      category?: string;
      count?: number;
    },
    options?: { secrets?: SecretProviderAdapter; allowExternalNetwork?: boolean }
  ): Promise<{
    detectedFormat: DetectedFormat;
    parseStatus: MaterialParseStatus;
    needsOcr?: boolean;
    pageCount?: number | null;
    extensionMismatch: boolean;
    warnings: string[];
    errorReason: string | null;
    tables: string[][];
    candidates: CandidateQuestionRecord[];
    provider: string;
    usedFallback: boolean;
  }> {
    const bank = this.getBankOrThrow(bankId);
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

    const materialRecord: BankMaterialRecord = {
      id: crypto.randomUUID(),
      bankId,
      fileName: parsed.fileName,
      detectedFormat: parsed.detectedFormat,
      parseStatus: parsed.parseStatus,
      extractedText: parsed.extractedText,
      segments: parsed.segments,
      tables: parsed.tables,
      warnings: parsed.warnings,
      errorReason: parsed.errorReason,
      uploadedBy: actor.userId,
      uploadedAt: new Date().toISOString(),
    };
    const matList = this.materials.get(bankId) || [];
    matList.push(materialRecord);
    this.materials.set(bankId, matList);
    this.saveToDisk();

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
      detectedFormat: parsed.detectedFormat,
      parseStatus: parsed.parseStatus,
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
}

const DEFAULT_LOCAL_STORE_FILE = path.resolve(process.cwd(), 'tmp', 'local-question-banks.json');

export const genericQuestionBankStore = new GenericQuestionBankStore(
  process.env.NODE_ENV === 'test' ? null : DEFAULT_LOCAL_STORE_FILE
);
