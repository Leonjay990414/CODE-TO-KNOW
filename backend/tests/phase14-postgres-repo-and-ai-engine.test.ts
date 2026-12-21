import { describe, expect, it } from 'vitest';
import {
  PostgresQuestionBankRepository,
  PrismaLikeClient,
} from '../src/modules/generic-banks/postgres-bank.repository.js';
import {
  classifyMaterial,
  detectDuplicateQuestions,
  explainQuestion,
  extractKnowledgePoints,
  summarizeMaterial,
  validateAnswerWithSource,
} from '../src/modules/ai/ai-analysis-engine.js';

function createMockPrisma(options?: { failOnOptionCreate?: boolean }) {
  const banks = new Map<string, any>();
  const questions = new Map<string, any>();
  const candidates = new Map<string, any>();

  const buildClient = (
    txBanks: Map<string, any>,
    txQuestions: Map<string, any>,
    txCandidates: Map<string, any>
  ): PrismaLikeClient => ({
    $transaction: async (fn) => {
      // Isolated copy-on-write transaction sandbox so rollback leaves original maps untouched
      const snapBanks = new Map(txBanks);
      const snapQuestions = new Map(txQuestions);
      const snapCandidates = new Map(
        Array.from(txCandidates.entries()).map(([k, v]) => [k, { ...v }])
      );
      const result = await fn(buildClient(snapBanks, snapQuestions, snapCandidates));
      txBanks.clear();
      snapBanks.forEach((v, k) => txBanks.set(k, v));
      txQuestions.clear();
      snapQuestions.forEach((v, k) => txQuestions.set(k, v));
      txCandidates.clear();
      snapCandidates.forEach((v, k) => txCandidates.set(k, v));
      return result;
    },
    questionBank: {
      findMany: async () => Array.from(txBanks.values()),
      findUnique: async ({ where }: any) => txBanks.get(where.id) || null,
      create: async ({ data }: any) => {
        const rec = { ...data, createdAt: '2026-12-21T00:00:00.000Z', updatedAt: '2026-12-21T00:00:00.000Z' };
        txBanks.set(rec.id, rec);
        return rec;
      },
      update: async ({ where, data }: any) => {
        const next = { ...txBanks.get(where.id), ...data };
        txBanks.set(where.id, next);
        return next;
      },
      delete: async ({ where }: any) => txBanks.delete(where.id),
    },
    question: {
      create: async ({ data }: any) => {
        txQuestions.set(data.id, data);
        return data;
      },
      update: async ({ where, data }: any) => ({ ...txQuestions.get(where.id), ...data }),
      delete: async ({ where }: any) => txQuestions.delete(where.id),
    },
    questionOption: {
      createMany: async () => {
        if (options?.failOnOptionCreate) {
          throw new Error('Simulated DB constraint failure during option insert');
        }
        return { count: 2 };
      },
    },
    questionBankCandidate: {
      findUnique: async ({ where }: any) => txCandidates.get(where.id) || null,
      update: async ({ where, data }: any) => {
        const next = { ...txCandidates.get(where.id), ...data };
        txCandidates.set(where.id, next);
        return next;
      },
    },
  });

  return {
    client: buildClient(banks, questions, candidates),
    seedCandidate: (c: any) => candidates.set(c.id, c),
    getCandidate: (id: string) => candidates.get(id),
    questionCount: () => questions.size,
  };
}

describe('Phase 14: PostgresQuestionBankRepository (Transactions & Rollback) + AI Analysis Engine', () => {
  it('enforces private default, classroom access, and rolls back candidate approval on transaction error', async () => {
    const mockDb = createMockPrisma({ failOnOptionCreate: true });
    const repo = new PostgresQuestionBankRepository(mockDb.client);

    const teacher = { userId: 't-1', roles: ['TEACHER'], classroomIds: ['cls-1'] };
    const studentIn = { userId: 's-1', roles: ['STUDENT'], classroomIds: ['cls-1'] };
    const studentOut = { userId: 's-2', roles: ['STUDENT'], classroomIds: ['cls-2'] };

    // Student cannot create public bank directly
    await expect(
      repo.createBank(studentIn, { title: '非法公開', subject: '數學', visibility: 'public' })
    ).rejects.toThrow();

    // Classroom bank accessible to enrolled student, denied to outsider
    const classBank = await repo.createBank(teacher, {
      title: '資安班級題庫',
      subject: '資安',
      visibility: 'classroom',
      classroomId: 'cls-1',
    });
    expect((await repo.getBankById(studentIn, classBank.id)).id).toBe(classBank.id);
    await expect(repo.getBankById(studentOut, classBank.id)).rejects.toThrow();

    // Seed PENDING_REVIEW candidate with options
    mockDb.seedCandidate({
      id: 'cand-1',
      bankId: classBank.id,
      content: '【AI 候選題 #1｜待審核】HTTPS 使用哪種機制加密傳輸？',
      questionType: 'SINGLE_CHOICE',
      options: [
        { key: 'A', text: 'TLS' },
        { key: 'B', text: '明文' },
      ],
      correctAnswer: 'A',
      explanation: 'HTTPS 透過 TLS 進行傳輸層加密。',
      category: '網路安全',
      difficulty: 'medium',
      sourceMaterial: 'security.pdf',
      status: 'PENDING_REVIEW',
    });

    // Transaction failure mid-flight MUST roll back both Question insert and Candidate status
    await expect(
      repo.approveCandidateWithTransaction(teacher, classBank.id, 'cand-1', 'subj-1')
    ).rejects.toThrow('Simulated DB constraint failure');
    expect(mockDb.questionCount()).toBe(0);
    expect(mockDb.getCandidate('cand-1').status).toBe('PENDING_REVIEW');
  });

  it('commits candidate approval atomically inside Prisma transaction when valid', async () => {
    const mockDb = createMockPrisma({ failOnOptionCreate: false });
    const repo = new PostgresQuestionBankRepository(mockDb.client);
    const teacher = { userId: 't-1', roles: ['TEACHER'] };
    const bank = await repo.createBank(teacher, { title: '個人題庫', subject: '資訊' });
    expect(bank.visibility).toBe('private');

    mockDb.seedCandidate({
      id: 'cand-2',
      bankId: bank.id,
      content: '請說明最小權限原則。',
      questionType: 'SHORT_ANSWER',
      options: [],
      correctAnswer: '僅授予任務所需最低權限',
      explanation: '降低誤用與攻擊面。',
      category: '資安',
      difficulty: 'easy',
      sourceMaterial: 'notes.pdf',
      status: 'PENDING_REVIEW',
    });

    const approved = await repo.approveCandidateWithTransaction(teacher, bank.id, 'cand-2', 'subj-1');
    expect(approved.status).toBe('APPROVED');
    expect(mockDb.questionCount()).toBe(1);
    expect(mockDb.getCandidate('cand-2').status).toBe('APPROVED');
  });

  it('runs all AI Analysis Engine functions with honest citations, uncertain flags & LOCAL_RAG_FALLBACK', async () => {
    const material = {
      sourceMaterial: 'crypto.pdf',
      text: '[第 4 頁] 對稱式加密使用同一把金鑰進行加解密，速度較快。非對稱式加密則使用公鑰與私鑰配對。',
    };

    const sum = await summarizeMaterial(material);
    expect(sum.sourceMaterial).toBe('crypto.pdf');
    expect(sum.sourcePage).toBe(4);
    expect(sum.providerCategory).toBe('LOCAL_RAG_FALLBACK');

    const kps = await extractKnowledgePoints(material);
    expect(kps.data.points.length).toBeGreaterThan(0);

    const cls = await classifyMaterial(material);
    expect(cls.data.category).toBe('資訊安全');

    const exp = await explainQuestion({
      ...material,
      question: '對稱式加密的特性為何？',
      correctAnswer: '使用同一把金鑰進行加解密',
    });
    expect(exp.sourcePage).toBe(4);

    const dup = detectDuplicateQuestions('對稱式加密的特性為何？', ['  對稱式加密的特性為何？  ']);
    expect(dup.isDuplicate).toBe(true);

    // Grounded answer vs ungrounded fabricated answer
    const grounded = validateAnswerWithSource({
      ...material,
      proposedAnswer: '使用同一把金鑰進行加解密',
    });
    expect(grounded.data.hasSourceSupport).toBe(true);
    expect(grounded.uncertain).toBe(false);

    const ungrounded = validateAnswerWithSource({
      ...material,
      proposedAnswer: '量子衛星火星軌道傳輸協議',
    });
    expect(ungrounded.data.hasSourceSupport).toBe(false);
    expect(ungrounded.uncertain).toBe(true);
  });
});
