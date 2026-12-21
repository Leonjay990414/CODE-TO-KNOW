/**
 * 智慧題庫平台 — 通用題庫 Repository 抽象層
 *
 * 目的：
 * 1. 統一題庫資料存取契約，避免 API 層耦合於單一儲存實作。
 * 2. 當 USE_POSTGRES_BANK_REPO=true 時，強制使用 PostgresQuestionBankRepository（PostgreSQL + Prisma）；
 *    若 PostgreSQL 尚未就緒則明確拋出 503 POSTGRES_NOT_READY，絕不靜默降級回寫本機 JSON。
 * 3. 本機尚未切換至 PostgreSQL 時，使用具備原子磁碟寫入的 LocalFileQuestionBankRepository。
 */

import { AppError } from '../../utils/errors.js';
import {
  ActorContext,
  BankQuestionRecord,
  BankVisibility,
  CandidateQuestionRecord,
  GenericQuestionBankStore,
  genericQuestionBankStore,
  QuestionBankRecord,
} from './generic-bank.service.js';

export type MaybePromise<T> = T | Promise<T>;

export type BankPersistenceMode =
  | 'POSTGRESQL_PRISMA'
  | 'LOCAL_FILE_STORE_PENDING_POSTGRES'
  | 'LOCAL_IN_MEMORY_ADAPTER';

export interface QuestionBankRepository {
  readonly mode: BankPersistenceMode;
  listBanks(
    actor: ActorContext,
    filters?: { subject?: string; visibility?: BankVisibility; search?: string }
  ): MaybePromise<Array<QuestionBankRecord & { questionCount: number; pendingCandidateCount: number }>>;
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
  ): MaybePromise<QuestionBankRecord>;
  getBankDetail(
    actor: ActorContext,
    bankId: string,
    filters?: { category?: string; tag?: string; search?: string }
  ): MaybePromise<{
    bank: QuestionBankRecord;
    questions: BankQuestionRecord[];
    pendingCandidates: CandidateQuestionRecord[];
    isEmpty: boolean;
  }>;
  updateBank(
    actor: ActorContext,
    bankId: string,
    patch: Partial<Pick<QuestionBankRecord, 'title' | 'description' | 'subject' | 'visibility' | 'tags'>>
  ): MaybePromise<QuestionBankRecord>;
  deleteBank(actor: ActorContext, bankId: string): MaybePromise<void>;
  addQuestion(
    actor: ActorContext,
    bankId: string,
    input: Parameters<GenericQuestionBankStore['addQuestion']>[2]
  ): MaybePromise<BankQuestionRecord>;
  updateQuestion(
    actor: ActorContext,
    bankId: string,
    questionId: string,
    patch: Parameters<GenericQuestionBankStore['updateQuestion']>[3]
  ): MaybePromise<BankQuestionRecord>;
  deleteQuestion(actor: ActorContext, bankId: string, questionId: string): MaybePromise<void>;
  batchImportQuestions(
    actor: ActorContext,
    bankId: string,
    items: Parameters<GenericQuestionBankStore['batchImportQuestions']>[2]
  ): MaybePromise<ReturnType<GenericQuestionBankStore['batchImportQuestions']>>;
  exportBank(actor: ActorContext, bankId: string): MaybePromise<ReturnType<GenericQuestionBankStore['exportBank']>>;
  generateCandidateQuestions(
    actor: ActorContext,
    bankId: string,
    input: Parameters<GenericQuestionBankStore['generateCandidateQuestions']>[2],
    options?: Parameters<GenericQuestionBankStore['generateCandidateQuestions']>[3]
  ): Promise<Awaited<ReturnType<GenericQuestionBankStore['generateCandidateQuestions']>>>;
  uploadAndParseMaterial(
    actor: ActorContext,
    bankId: string,
    input: Parameters<GenericQuestionBankStore['uploadAndParseMaterial']>[2],
    options?: Parameters<GenericQuestionBankStore['uploadAndParseMaterial']>[3]
  ): Promise<Awaited<ReturnType<GenericQuestionBankStore['uploadAndParseMaterial']>>>;
  approveCandidate(actor: ActorContext, bankId: string, candidateId: string): MaybePromise<BankQuestionRecord>;
  rejectCandidate(actor: ActorContext, bankId: string, candidateId: string): MaybePromise<void>;
}

export class LocalFileQuestionBankRepository implements QuestionBankRepository {
  readonly mode: BankPersistenceMode;
  constructor(private readonly store: GenericQuestionBankStore) {
    this.mode =
      process.env.NODE_ENV === 'test'
        ? 'LOCAL_IN_MEMORY_ADAPTER'
        : 'LOCAL_FILE_STORE_PENDING_POSTGRES';
  }

  listBanks(actor: ActorContext, filters?: { subject?: string; visibility?: BankVisibility; search?: string }) {
    return this.store.listBanks(actor, filters);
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
  ) {
    return this.store.createBank(actor, input);
  }

  getBankDetail(actor: ActorContext, bankId: string, filters?: { category?: string; tag?: string; search?: string }) {
    return this.store.getBankDetail(actor, bankId, filters);
  }

  updateBank(
    actor: ActorContext,
    bankId: string,
    patch: Partial<Pick<QuestionBankRecord, 'title' | 'description' | 'subject' | 'visibility' | 'tags'>>
  ) {
    return this.store.updateBank(actor, bankId, patch);
  }

  deleteBank(actor: ActorContext, bankId: string) {
    return this.store.deleteBank(actor, bankId);
  }

  addQuestion(
    actor: ActorContext,
    bankId: string,
    input: Parameters<GenericQuestionBankStore['addQuestion']>[2]
  ) {
    return this.store.addQuestion(actor, bankId, input);
  }

  updateQuestion(
    actor: ActorContext,
    bankId: string,
    questionId: string,
    patch: Parameters<GenericQuestionBankStore['updateQuestion']>[3]
  ) {
    return this.store.updateQuestion(actor, bankId, questionId, patch);
  }

  deleteQuestion(actor: ActorContext, bankId: string, questionId: string) {
    return this.store.deleteQuestion(actor, bankId, questionId);
  }

  batchImportQuestions(
    actor: ActorContext,
    bankId: string,
    items: Parameters<GenericQuestionBankStore['batchImportQuestions']>[2]
  ) {
    return this.store.batchImportQuestions(actor, bankId, items);
  }

  exportBank(actor: ActorContext, bankId: string) {
    return this.store.exportBank(actor, bankId);
  }

  generateCandidateQuestions(
    actor: ActorContext,
    bankId: string,
    input: Parameters<GenericQuestionBankStore['generateCandidateQuestions']>[2],
    options?: Parameters<GenericQuestionBankStore['generateCandidateQuestions']>[3]
  ) {
    return this.store.generateCandidateQuestions(actor, bankId, input, options);
  }

  uploadAndParseMaterial(
    actor: ActorContext,
    bankId: string,
    input: Parameters<GenericQuestionBankStore['uploadAndParseMaterial']>[2],
    options?: Parameters<GenericQuestionBankStore['uploadAndParseMaterial']>[3]
  ) {
    return this.store.uploadAndParseMaterial(actor, bankId, input, options);
  }

  approveCandidate(actor: ActorContext, bankId: string, candidateId: string) {
    return this.store.approveCandidate(actor, bankId, candidateId);
  }

  rejectCandidate(actor: ActorContext, bankId: string, candidateId: string) {
    return this.store.rejectCandidate(actor, bankId, candidateId);
  }
}

export const activeQuestionBankRepository: QuestionBankRepository =
  new LocalFileQuestionBankRepository(genericQuestionBankStore);

let postgresRepoSingleton: QuestionBankRepository | null = null;

export function registerPostgresQuestionBankRepository(repo: QuestionBankRepository): void {
  postgresRepoSingleton = repo;
}

export async function resolveQuestionBankRepository(
  verifyPgFn?: () => Promise<boolean>
): Promise<QuestionBankRepository> {
  if (process.env.USE_POSTGRES_BANK_REPO === 'true') {
    if (!postgresRepoSingleton) {
      throw new AppError(
        503,
        '已啟用 USE_POSTGRES_BANK_REPO=true，但 PostgresQuestionBankRepository 尚未註冊，拒絕靜默回退至 LocalFile。',
        'POSTGRES_NOT_READY'
      );
    }
    if (verifyPgFn) {
      const ok = await verifyPgFn();
      if (!ok) {
        throw new AppError(
          503,
          'PostgreSQL 資料庫尚未就緒或 QuestionBank 資料表不可用，拒絕靜默回退至 LocalFile。',
          'POSTGRES_NOT_READY'
        );
      }
    }
    return postgresRepoSingleton;
  }

  return activeQuestionBankRepository;
}

/**
 * 與既有 schema.prisma 之重用對應表（不重複建立會員或舊表）
 */
export const PRISMA_REUSE_MAPPING = {
  users: 'User / UserProfile / UserIdentity / Session',
  classrooms: 'Class / ClassEnrollment / ClassAssignment',
  subjects: 'Certification / Subject',
  questions: 'Question / QuestionOption / QuestionTag / QuestionTagRelation / QuestionRevision',
  exams: 'ExamPaper / ExamAttempt / ExamAnswerSnapshot',
  wrongQuestions: 'WrongQuestionRecord / QuestionBookmark',
  materials: 'PdfResource / PdfUploadRecord / PdfQuestionLink / LearningResourceAsset',
  aiChats: 'AIChatSession / AIChatMessage / StudentWeaknessAnalysis',
} as const;
