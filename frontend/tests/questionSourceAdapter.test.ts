import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  fetchAccessibleQuestionBanks,
  fetchBankQuestionsAsModels,
  filterAndDrawQuestions,
  getDemoQuestionPool,
  mapBankQuestionToTheoryModel,
  QUESTION_SOURCE_LABELS,
} from '../src/utils/questionSourceAdapter';

describe('QuestionSource Adapter & Generic Pool (ZHIQ)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks anonymous users from fetching private member banks', async () => {
    const res = await fetchAccessibleQuestionBanks(false);
    expect(res.banks).toEqual([]);
    expect(res.persistenceMode).toBe('ANONYMOUS_EPHEMERAL');
  });

  it('returns API_UNAVAILABLE safely when bank source API returns 403/500 or network error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false }), { status: 403 })
    );
    const forbiddenRes = await fetchAccessibleQuestionBanks(true);
    expect(forbiddenRes.banks).toEqual([]);
    expect(forbiddenRes.persistenceMode).toBe('API_UNAVAILABLE');

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network down'));
    const netErrRes = await fetchAccessibleQuestionBanks(true);
    expect(netErrRes.banks).toEqual([]);
    expect(netErrRes.persistenceMode).toBe('API_UNAVAILABLE');
  });

  it('handles empty question banks safely without crashing', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ success: true, data: { bank: { title: '空白題庫' }, questions: [] } }), { status: 200 })
    );
    const emptyBankQuestions = await fetchBankQuestionsAsModels('bank-empty', '空白題庫');
    expect(emptyBankQuestions).toEqual([]);
  });

  it('maps PostgreSQL BankQuestionDto into TheoryQuestionModel with source metadata', () => {
    const mapped = mapBankQuestionToTheoryModel(
      {
        id: 'q-pg-1',
        bankId: 'bank-1',
        content: '二元搜尋的時間複雜度為何？',
        questionType: 'SINGLE_CHOICE',
        options: [
          { key: 'A', text: 'O(log n)' },
          { key: 'B', text: 'O(n^2)' },
        ],
        correctAnswer: 'A',
        explanation: '每次將搜尋區間折半。',
        category: '演算法',
        difficulty: 'medium',
        tags: ['搜尋'],
        sourceMaterial: 'algo-notes.txt',
        sourcePage: 3,
        status: 'ACTIVE',
      },
      0,
      '演算法題庫'
    );

    expect(mapped.id).toBe('q-pg-1');
    expect(mapped.sectionName).toBe('演算法題庫');
    expect(mapped.sourceDoc).toBe('algo-notes.txt');
    expect(mapped.officialPage).toBe(3);
    expect(mapped.isDemo).toBe(false);
  });

  it('filters by subject, difficulty, count and handles empty pools safely', () => {
    const demo = getDemoQuestionPool();
    expect(demo.length).toBeGreaterThan(0);
    expect(demo.every((q) => q.isDemo === true)).toBe(true);

    const drawn = filterAndDrawQuestions(demo, { difficulty: 'easy', count: 2, random: true });
    expect(drawn.length).toBeLessThanOrEqual(2);

    const empty = filterAndDrawQuestions([], { difficulty: 'hard', count: 5, random: true });
    expect(empty).toEqual([]);

    expect(QUESTION_SOURCE_LABELS.personal).toBe('個人私人題庫');
    expect(QUESTION_SOURCE_LABELS.public).toBe('公開共享題庫');
  });
});
